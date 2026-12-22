"""Needs Postgres: `just db`, or TEST_DATABASE_URL. Uses its own temporary database."""

import asyncio
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from decimal import Decimal
from pathlib import Path

import psycopg
import pytest
from fastapi.testclient import TestClient
from govend import db, store
from govend.api import app
from govend.workflows import TASK_QUEUE, UpdateData
from psycopg.conninfo import make_conninfo
from sources.actas import Session, Vote
from sources.asamblea import Assembly, Deputy, Veto
from sources.sicop import AwardLine
from temporalio import activity
from temporalio.exceptions import ApplicationError
from temporalio.testing import WorkflowEnvironment
from temporalio.worker import Worker

SERVER = os.environ.get("TEST_DATABASE_URL") or db.LOCAL
MIGRATIONS = sorted((Path(__file__).parents[1] / "supabase/migrations").glob("*.sql"))


@pytest.fixture
def conn(monkeypatch):
    name = f"crgov_test_{os.getpid()}"
    with psycopg.connect(SERVER, autocommit=True) as admin:
        admin.execute(f"create database {name} template template0")
        try:
            url = make_conninfo(SERVER, dbname=name)
            monkeypatch.setenv("DATABASE_URL", url)
            with psycopg.connect(url, autocommit=True) as c:
                c.execute("create schema if not exists extensions")
                for m in MIGRATIONS:
                    c.execute(m.read_text())
                yield c
        finally:
            admin.execute(f"drop database {name} with (force)")


def line(**changes) -> AwardLine:
    base = {
        "procedimiento": "2026LD-1",
        "descripcion": "Compra de botas",
        "institucion_cedula": "4000",
        "institucion": "Instituto Eléctrico",
        "proveedor_cedula": "3101",
        "proveedor": "Botas CR S.A.",
        "tipo": "Licitación menor",
        "fecha": date(2026, 11, 9),
        "monto": Decimal("100.40"),
    }
    return AwardLine(**{**base, **changes})


def test_awards_are_replaced_and_searchable(conn):
    store.save_awards(conn, [line(procedimiento="viejo")])
    store.save_awards(
        conn,
        [
            line(),
            line(monto=Decimal("50.20")),
            line(fecha=date(2026, 12, 1), monto=Decimal(10), institucion="Instituto Eléctrico Nacional"),
            line(fecha=date(2026, 12, 2), procedimiento="2026LD-2", institucion_cedula="4001", institucion="Otro"),
        ],
    )
    with TestClient(app) as client:
        compras = client.get("/compras").json()
        months = {m["mes"]: m["monto"] for m in compras["meses"]}
        assert (months["2026-11"], months["2026-12"], months["2023-01"]) == (151, 110, 0)
        assert max(months) == "2026-12", "months after the last award would read as zero spending"
        assert [i["slug"] for i in compras["instituciones"]] == ["instituto-electrico-nacional", "otro"]

        found = client.get("/compras/contratos", params={"q": "BOTAS electrico"}).json()
        assert (found["total"], found["contratos"][0]["monto"]) == (1, 161)
        weeks = client.get("/compras/semanas", params={"desde": "2026-11-01"}).json()
        summary = [(w["inicio"], w["contratos"], w["monto"]) for w in weeks]
        assert summary == [("2026-11-30", 2, 110), ("2026-11-09", 1, 151)], "each week counts only its own awards"
        assert weeks[1]["mayores"][0]["procedimiento"] == "2026LD-1"
        assert client.get("/compras/contratos", params={"q": "%"}).json()["total"] == 0
        assert client.get("/compras/instituciones/no-existe").status_code == 404
        # Supplier ids can belong to people.
        assert "3101" not in client.get("/compras/instituciones/otro").text + str(compras) + str(found)


def test_many_requests_at_once_do_not_deadlock(conn):
    with TestClient(app) as client, ThreadPoolExecutor(80) as threads:
        responses = list(threads.map(lambda _: client.get("/asamblea").status_code, range(160)))
    assert responses == [200] * 160


def test_failed_save_keeps_previous_data(conn):
    store.save_awards(conn, [line()])
    with pytest.raises(psycopg.Error):
        store.save_awards(conn, [line(monto=Decimal(-1))])
    assert conn.execute("select sum(monto) from crgov.contratos").fetchone() == (Decimal("100.40"),)


def test_votes_and_attendance(conn):
    def assembly(*people):
        return Assembly([Deputy(i, s, n, "PLN", "Limón", None, None, []) for i, s, n in people], [], [])

    people = [(1, "ana", "Ana"), (2, "beto", "Beto"), (3, "carla", "Carla")]
    store.save_assembly(conn, assembly(*people))
    votes = [
        Vote("LEY EXP 24290", "24.290", "Aprobado", None, ["Ana"], ["Beto"], []),
        Vote("OTRA", None, None, None, ["Ana"], [], None),
    ]
    act = Session("2026-2027", "Ordinaria", 9, date(2026, 5, 20), ["Ana"], votes, {"24.290": "LEY DE PRUEBA"})
    store.save_session(conn, act, {n: s for _, s, n in people})
    assert store.known_sessions(conn) == {("2026-2027", "Ordinaria", 9)}
    # Carla leaves and Ana's name is corrected: what the acts say about them stays.
    store.save_assembly(conn, assembly((1, "ana-maria", "Ana María"), people[1]))
    with TestClient(app) as client:
        found = client.get("/asamblea/votaciones").json()
        deputies = client.get("/asamblea").json()["diputados"]
    assert found["diputados"] == ["ana", "beto", "carla"]
    assert found["sesiones"][0]["asistencia"] == "PVA", "Beto voted, so he cannot be shown as absent"
    assert [v["votos"] for v in found["votaciones"]] == ["FCA", "FXX"]
    assert [(d["nombre"], d["activo"]) for d in deputies] == [("Ana María", True), ("Beto", True), ("Carla", False)]


def test_veto_without_date_says_when_it_was_uploaded(conn):
    vetoes = [
        Veto("24.207", None, "2025-02-28", "Vuelos", "https://x/1"),
        Veto("22.817", "2025-05-06", "2025-05-07", "Pensiones", "https://x/2"),
    ]
    store.save_assembly(conn, Assembly([], [], vetoes))
    with TestClient(app) as client:
        found = client.get("/asamblea").json()["vetos"]
    assert [(v["fecha"], v["subido"]) for v in found] == [("2025-05-06", "2025-05-07"), (None, "2025-02-28")]


def test_error_keeps_date_of_last_good_update(conn):
    store.record_result(conn, "compras", None)
    store.record_result(conn, "compras", "HTTP 500")
    date_, error = conn.execute("select actualizado, error from crgov.fuentes").fetchone()
    assert date_ is not None and error == "HTTP 500"


def test_one_failing_source_does_not_stop_the_others():
    recorded = []

    @activity.defn(name="update_source")
    async def update(source: str) -> None:
        if source == "asamblea":
            raise ApplicationError("caída", non_retryable=True)

    @activity.defn(name="record_failure")
    async def record(source: str, error: str) -> None:
        recorded.append((source, error))

    async def run():
        async with await WorkflowEnvironment.start_local() as env:
            async with Worker(env.client, task_queue=TASK_QUEUE, workflows=[UpdateData], activities=[update, record]):
                return await env.client.execute_workflow(
                    UpdateData.run, ["asamblea", "compras"], id="test", task_queue=TASK_QUEUE
                )

    result = asyncio.run(run())
    assert result["compras"] is None and "caída" in result["asamblea"]
    assert [s for s, _ in recorded] == ["asamblea"]
