from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import date
from typing import Annotated, Any

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from psycopg import Connection
from psycopg_pool import ConnectionPool
from sources.text import fold

from . import db, models

type Row = dict[str, Any]
type Params = tuple[Any, ...] | Row | None


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    with db.pool() as pool:
        app.state.pool = pool
        yield


app = FastAPI(title="GobiernoCR API", lifespan=lifespan)


class Reader:
    """Each query takes its own connection and returns it right away.

    Holding one for a whole request can deadlock: waiting requests fill the thread pool that the others need to finish.
    """

    def __init__(self, request: Request) -> None:
        self._pool: ConnectionPool[Connection[Row]] = request.app.state.pool

    def all(self, query: str, params: Params = None) -> list[Row]:
        with self._pool.connection() as conn:
            return conn.execute(query, params).fetchall()

    def one(self, query: str, params: Params = None) -> Row | None:
        with self._pool.connection() as conn:
            return conn.execute(query, params).fetchone()


Db = Annotated[Reader, Depends()]

YEARS = """(select jsonb_agg(jsonb_build_object('anio', anio, 'monto', monto) order by anio) from (
  select extract(year from fecha)::int as anio, round(sum(monto)) as monto
  from crgov.adjudicaciones where institucion_cedula = i.cedula group by 1) y)"""


@app.get("/health")
def health(read: Db) -> dict[str, bool]:
    read.all("select 1")
    return {"ok": True}


@app.get("/compras", response_model=models.Compras)
def compras(read: Db) -> Row:
    [totals] = read.all(
        """select max(fecha) as ultima_adjudicacion, count(distinct proveedor_cedula) as total_proveedores
        from crgov.adjudicaciones"""
    )
    if not totals["ultima_adjudicacion"]:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "No data yet")
    # Months missing in the source are returned with zero lines. The series ends at the last award: a new year
    # starts with weeks of no data, which would read as zero spending.
    months = read.all(
        """select to_char(m, 'YYYY-MM') as mes, coalesce(round(sum(monto)), 0) as monto,
          coalesce(sum(lineas), 0) as lineas
        from generate_series('2023-01-01'::timestamp, %s::timestamp, interval '1 month') m
        left join crgov.adjudicaciones a on a.fecha >= m and a.fecha < m + interval '1 month'
        group by m order by m""",
        (totals["ultima_adjudicacion"],),
    )
    institutions = read.all(
        f"""select i.slug, i.cedula, i.nombre, round(sum(a.monto)) as total, {YEARS} as anios
        from crgov.instituciones i join crgov.adjudicaciones a on a.institucion_cedula = i.cedula
        group by i.cedula order by total desc"""
    )
    suppliers = read.all(
        """select p.nombre, round(sum(a.monto)) as monto
        from crgov.proveedores p join crgov.adjudicaciones a on a.proveedor_cedula = p.cedula
        group by p.cedula order by monto desc limit 50"""
    )
    return {**totals, "meses": months, "instituciones": institutions, "proveedores": suppliers}


@app.get("/compras/contratos", response_model=models.Contratos)
def contratos(
    read: Db,
    q: Annotated[str, Query(max_length=100)] = "",
    institucion: str | None = None,
    anio: Annotated[int | None, Query(ge=2000, le=2100)] = None,
    mes: Annotated[str | None, Query(pattern=r"^20\d\d-(0[1-9]|1[0-2])$")] = None,
    limite: Annotated[int, Query(ge=1, le=500)] = 20,
    desde: Annotated[int, Query(ge=0, le=100_000)] = 0,
) -> Row:
    """Contracts from largest to smallest. Every word in `q` must appear."""
    where = ["true"]
    params: Row = {"limit": limite, "offset": desde}
    for i, word in enumerate(fold(q).split()[:8]):
        where.append(f"busqueda like %(w{i})s")
        params[f"w{i}"] = "%" + word.replace("\\", r"\\").replace("%", r"\%").replace("_", r"\_") + "%"
    if institucion:
        where.append("slug = %(slug)s")
        params["slug"] = institucion
    if anio:
        where.append("extract(year from fecha) = %(anio)s")
        params["anio"] = anio
    if mes:
        where.append("to_char(fecha, 'YYYY-MM') = %(mes)s")
        params["mes"] = mes
    condition = " and ".join(where)
    [count] = read.all(f"select count(*) as n from crgov.contratos where {condition}", params)
    rows = read.all(
        f"""select procedimiento, descripcion, institucion, slug, proveedor, tipo, fecha, round(monto) as monto
        from crgov.contratos where {condition}
        order by crgov.contratos.monto desc, procedimiento, proveedor limit %(limit)s offset %(offset)s""",
        params,
    )
    return {"total": count["n"], "contratos": rows}


@app.get("/compras/semanas", response_model=list[models.SemanaCompras])
def semanas(read: Db, desde: date) -> list[Row]:
    """Awards of each week, Monday to Sunday, with its five largest. A contract awarded in parts counts in each week
    only for the part of that week."""
    return read.all(
        """with c as (
          select date_trunc('week', fecha)::date as inicio, procedimiento, proveedor_cedula,
            min(institucion_cedula) as institucion_cedula, min(descripcion) as descripcion, min(tipo) as tipo,
            max(fecha) as fecha, sum(monto) as monto
          from crgov.adjudicaciones where fecha >= %s group by 1, 2, 3),
        r as (select *, row_number() over (partition by inicio order by monto desc, procedimiento, proveedor_cedula) n
          from c)
        select inicio, count(*) as contratos, round(sum(monto)) as monto,
          jsonb_agg(jsonb_build_object('procedimiento', procedimiento, 'descripcion', descripcion,
            'institucion', i.nombre, 'slug', i.slug, 'proveedor', p.nombre, 'tipo', tipo, 'fecha', fecha,
            'monto', round(monto)) order by n) filter (where n <= 5) as mayores
        from r join crgov.instituciones i on i.cedula = institucion_cedula
          join crgov.proveedores p on p.cedula = proveedor_cedula
        group by inicio order by inicio desc""",
        (desde,),
    )


@app.get("/compras/instituciones/{slug}", response_model=models.Institucion)
def institucion(read: Db, slug: str) -> Row:
    row = read.one(
        f"""select i.cedula, i.slug, i.nombre, {YEARS} as anios,
          (select round(sum(monto)) from crgov.adjudicaciones where institucion_cedula = i.cedula) as total
        from crgov.instituciones i where slug = %s""",
        (slug,),
    )
    if not row:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Institution not found")
    types = read.all(
        """select tipo as nombre, round(sum(monto)) as monto from crgov.adjudicaciones
        where institucion_cedula = %s group by tipo order by monto desc""",
        (row["cedula"],),
    )
    suppliers = read.all(
        """select p.nombre, round(sum(a.monto)) as monto
        from crgov.adjudicaciones a join crgov.proveedores p on p.cedula = a.proveedor_cedula
        where a.institucion_cedula = %s group by p.cedula order by monto desc limit 10""",
        (row["cedula"],),
    )
    return {**row, "tipos": types, "proveedores": suppliers}


@app.get("/asamblea", response_model=models.Asamblea)
def asamblea(read: Db) -> Row:
    deputies = read.all(
        """select slug, nombre, partido, provincia, profesion, correo, activo,
          coalesce((select jsonb_agg(jsonb_build_object('mes', mes, 'url', url) order by mes desc nulls last)
            from crgov.intervenciones where diputado = slug), '[]') as intervenciones
        from crgov.diputados order by slug"""
    )
    laws = read.all("select * from crgov.leyes order by numero desc")
    vetoes = read.all("select * from crgov.vetos order by coalesce(fecha, subido) desc")
    return {"diputados": deputies, "leyes": laws, "vetos": vetoes}


@app.get("/asamblea/votaciones", response_model=models.Votaciones)
def votaciones(read: Db) -> Row:
    """Every plenary session and vote. One letter per deputy keeps 250,000 votes in about 1 MB."""
    deputies = [r["slug"] for r in read.all("select slug from crgov.diputados order by slug")]
    sessions = read.all("select * from crgov.sesiones order by fecha desc, tipo, numero desc")
    votes = read.all("select * from crgov.votaciones order by sesion, orden")
    voted: dict[str, set[str]] = {}
    for v in votes:
        voted.setdefault(v["sesion"], set()).update(v["a_favor"], v["en_contra"])
        letters = dict.fromkeys(v["a_favor"], "F") | dict.fromkeys(v["en_contra"], "C")
        letters |= dict.fromkeys(v["sin_votar"] or [], "N")
        missing = "X" if v["sin_votar"] is None else "A"
        v["votos"] = "".join(letters.get(d, missing) for d in deputies)
    for s in sessions:
        letters = dict.fromkeys(voted.get(s["id"], []), "V") | dict.fromkeys(s["presentes"], "P")
        s["asistencia"] = "".join(letters.get(d, "A") for d in deputies)
    titles = read.all(
        "select numero, mode() within group (order by titulo) as titulo from crgov.expedientes group by 1 order by 1"
    )
    return {
        "diputados": deputies,
        "sesiones": sessions,
        "votaciones": votes,
        "expedientes": {t["numero"]: t["titulo"] for t in titles},
    }


@app.get("/gobierno", response_model=list[models.Jerarca])
def gobierno(read: Db) -> list[Row]:
    return read.all("select * from crgov.jerarcas order by grupo, orden")


@app.get("/economia", response_model=models.Economia)
def economia(read: Db) -> Row:
    series: dict[str, list[Row]] = {}
    for r in read.all("select * from crgov.indicadores order by clave, anio"):
        series.setdefault(r["clave"], []).append(r)
    return {
        "indicadores": series,
        "tipo_cambio": read.all("select * from crgov.tipo_cambio order by fecha"),
    }


@app.get("/presupuesto", response_model=models.Presupuesto)
def presupuesto(read: Db) -> Row:
    """Latest budget law."""
    row = read.one("select * from crgov.presupuestos order by anio desc limit 1")
    if not row:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "No data yet")
    lines = read.all(
        "select * from crgov.presupuesto_instituciones where anio = %s order by aprobado desc", (row["anio"],)
    )
    return {**row, "instituciones": lines}


@app.get("/fuentes", response_model=list[models.Fuente])
def fuentes(read: Db) -> list[Row]:
    return read.all("select * from crgov.fuentes order by clave")
