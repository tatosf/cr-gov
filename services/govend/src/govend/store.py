"""Writes. Each function replaces one source in a single transaction, so readers never see half an update."""

from collections.abc import Iterable
from decimal import Decimal
from typing import Any

from psycopg import Connection, Cursor
from sources.actas import Key, Session
from sources.asamblea import Assembly
from sources.economia import ExchangeRate
from sources.gabinete import Official
from sources.presupuesto import Budget
from sources.sicop import AwardLine
from sources.text import slug


def _copy(cur: Cursor, table: str, columns: str, rows: Iterable[tuple[Any, ...]]) -> None:
    with cur.copy(f"copy crgov.{table} ({columns}) from stdin") as copy:
        for row in rows:
            copy.write_row(row)


def save_awards(conn: Connection, lines: list[AwardLine]) -> None:
    """`lines` must be sorted by date: the latest name of each institution and supplier wins."""
    institutions = {x.institucion_cedula: x.institucion for x in lines}
    suppliers = {x.proveedor_cedula: x.proveedor for x in lines}
    slugs: dict[str, str] = {}
    for cedula, name in institutions.items():
        base = slug(name)
        slugs[f"{base}-{cedula}" if base in slugs else base] = cedula
    groups: dict[tuple[Any, ...], list[Any]] = {}
    for x in lines:
        key = (x.procedimiento, x.proveedor_cedula, x.institucion_cedula, x.descripcion, x.tipo, x.fecha)
        total = groups.setdefault(key, [Decimal(0), 0])
        total[0] += x.monto
        total[1] += 1
    with conn.transaction(), conn.cursor() as cur:
        cur.execute("delete from crgov.adjudicaciones")
        cur.execute("delete from crgov.instituciones")
        cur.execute("delete from crgov.proveedores")
        _copy(cur, "instituciones", "cedula, slug, nombre", ((c, s, institutions[c]) for s, c in slugs.items()))
        _copy(cur, "proveedores", "cedula, nombre", suppliers.items())
        columns = "procedimiento, proveedor_cedula, institucion_cedula, descripcion, tipo, fecha, monto, lineas"
        _copy(cur, "adjudicaciones", columns, ((*key, *total) for key, total in groups.items()))
        cur.execute("refresh materialized view crgov.contratos")


def save_assembly(conn: Connection, data: Assembly) -> None:
    with conn.transaction(), conn.cursor() as cur:
        cur.execute("update crgov.diputados set activo = false")
        cur.executemany(
            """insert into crgov.diputados (id, slug, nombre, partido, provincia, profesion, correo)
            values (%s, %s, %s, %s, %s, %s, %s)
            on conflict (id) do update set nombre = excluded.nombre, partido = excluded.partido,
              provincia = excluded.provincia, profesion = excluded.profesion, correo = excluded.correo,
              activo = true""",
            [(d.id, d.slug, d.nombre, d.partido, d.provincia, d.profesion, d.correo) for d in data.diputados],
        )
        cur.execute("delete from crgov.intervenciones")
        slugs: dict[int, str] = dict(cur.execute("select id, slug from crgov.diputados").fetchall())
        speeches = ((slugs[d.id], s.mes, s.url) for d in data.diputados for s in d.intervenciones)
        _copy(cur, "intervenciones", "diputado, mes, url", speeches)
        cur.execute("delete from crgov.leyes")
        laws = ((x.numero, x.titulo, x.resumen, x.vigencia) for x in data.leyes)
        _copy(cur, "leyes", "numero, titulo, resumen, vigencia", laws)
        cur.execute("delete from crgov.vetos")
        _copy(
            cur,
            "vetos",
            "expediente, fecha, subido, tema, url",
            ((v.expediente, v.fecha, v.subido, v.tema, v.url) for v in data.vetos),
        )


def known_sessions(conn: Connection) -> set[Key]:
    return set(conn.execute("select legislatura, tipo, numero from crgov.sesiones").fetchall())


def save_session(conn: Connection, s: Session, slugs: dict[str, str]) -> None:
    """`slugs` maps the name of each deputy to their slug."""

    def ids(names: list[str]) -> list[str]:
        return [slugs[n] for n in names]

    key = slug(f"{s.legislatura} {s.tipo} {s.numero}")
    with conn.transaction(), conn.cursor() as cur:
        cur.execute(
            "insert into crgov.sesiones values (%s, %s, %s, %s, %s, %s)",
            (key, s.legislatura, s.tipo, s.numero, s.fecha, ids(s.presentes)),
        )
        cur.executemany(
            "insert into crgov.votaciones values (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
            [
                (key, i, v.propuesta, v.expediente, v.resultado, v.anuncio, ids(v.a_favor), ids(v.en_contra))
                + (None if v.sin_votar is None else ids(v.sin_votar),)
                for i, v in enumerate(s.votaciones, 1)
            ],
        )
        cur.executemany(
            "insert into crgov.expedientes values (%s, %s, %s)", [(key, n, t) for n, t in s.expedientes.items()]
        )


def save_cabinet(conn: Connection, cabinet: dict[str, list[Official]]) -> None:
    with conn.transaction(), conn.cursor() as cur:
        cur.execute("delete from crgov.jerarcas")
        rows = (
            (group, i, p.cargo, p.nombre, p.inicio, p.final)
            for group, people in cabinet.items()
            for i, p in enumerate(people)
        )
        _copy(cur, "jerarcas", "grupo, orden, cargo, nombre, inicio, final", rows)


def save_indicators(conn: Connection, series: dict[str, dict[int, float]]) -> None:
    with conn.transaction(), conn.cursor() as cur:
        cur.execute("delete from crgov.indicadores")
        _copy(cur, "indicadores", "clave, anio, valor", ((k, y, v) for k, s in series.items() for y, v in s.items()))


def save_exchange_rate(conn: Connection, rate: ExchangeRate) -> None:
    conn.execute(
        """insert into crgov.tipo_cambio values (%s, %s, %s)
        on conflict (fecha) do update set compra = excluded.compra, venta = excluded.venta""",
        (rate.fecha, rate.compra, rate.venta),
    )


def save_budget(conn: Connection, b: Budget) -> None:
    with conn.transaction(), conn.cursor() as cur:
        cur.execute("delete from crgov.presupuestos where anio = %s", (b.anio,))
        cur.execute(
            "insert into crgov.presupuestos values (%s, %s, %s, %s, %s, %s)",
            (b.anio, b.ley, b.fuente, b.corrientes, b.capital, b.deuda),
        )
        rows = ((b.anio, x.codigo, x.nombre, x.gastado, x.autorizado, x.aprobado) for x in b.instituciones)
        _copy(cur, "presupuesto_instituciones", "anio, codigo, nombre, gastado, autorizado, aprobado", rows)


def record_result(conn: Connection, source: str, error: str | None) -> None:
    conn.execute(
        """insert into crgov.fuentes values (%(source)s, case when %(error)s::text is null then now() end, %(error)s)
        on conflict (clave) do update set
          actualizado = coalesce(excluded.actualizado, fuentes.actualizado), error = excluded.error""",
        {"source": source, "error": error},
    )
