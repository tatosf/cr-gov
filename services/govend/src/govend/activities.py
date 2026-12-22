from collections.abc import Callable
from datetime import UTC, datetime

from psycopg import Connection
from sources import actas, asamblea, economia, gabinete, presupuesto, sicop
from sources.http import require
from temporalio import activity

from . import db, store


def _update_budget(conn: Connection) -> None:
    # A passed law does not change: read each PDF once.
    done = {anio for (anio,) in conn.execute("select anio from crgov.presupuestos")}
    for year in presupuesto.LAWS.keys() - done:
        store.save_budget(conn, presupuesto.fetch_budget(year))


def _update_votes(conn: Connection) -> None:
    # Each act is saved as soon as it is read, so a retry continues where the last attempt stopped.
    slugs: dict[str, str] = dict(conn.execute("select nombre, slug from crgov.diputados").fetchall())
    require(len(slugs) >= 50, "The acts need the list of deputies, which comes from the source 'asamblea'")
    for session in actas.fetch_sessions(store.known_sessions(conn), list(slugs)):
        store.save_session(conn, session, slugs)


UPDATES: dict[str, Callable[[Connection], None]] = {
    "compras": lambda c: store.save_awards(c, sicop.fetch_awards(datetime.now(UTC).date())),
    "asamblea": lambda c: store.save_assembly(c, asamblea.fetch_assembly()),
    "votaciones": _update_votes,
    "gabinete": lambda c: store.save_cabinet(c, gabinete.fetch_cabinet()),
    "economia": lambda c: store.save_indicators(c, economia.fetch_indicators()),
    "tipo-cambio": lambda c: store.save_exchange_rate(c, economia.fetch_exchange_rate()),
    "presupuesto": _update_budget,
}


@activity.defn
def update_source(source: str) -> None:
    """Fetch and save in one step: SICOP data is far over Temporal's 2 MB message limit."""
    with db.connect() as conn:
        conn.autocommit = True
        UPDATES[source](conn)
        store.record_result(conn, source, None)


@activity.defn
def record_failure(source: str, error: str) -> None:
    with db.connect() as conn:
        store.record_result(conn, source, error)
