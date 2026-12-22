"""Awards published by SICOP through Hacienda's Observatorio de Compra Pública."""

import re
import struct
import zlib
from collections.abc import Iterable, Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation

import httpx

from .http import SourceError, fetch, require
from .text import readable, sentence

BASE = "https://dlsaobservatorioprod.blob.core.windows.net/fs-synapse-observatorio-produccion/Zip/"
# Procurement law 9986 is in force since late 2022. Before 2023 the source is missing whole months.
FIRST_YEAR = 2023
MIN_LINES = 100_000


@dataclass(frozen=True, slots=True)
class AwardLine:
    procedimiento: str
    descripcion: str
    institucion_cedula: str
    institucion: str
    proveedor_cedula: str
    proveedor: str
    tipo: str
    fecha: date
    monto: Decimal  # colones


def _range(url: str, start: int, end: int) -> bytes:
    res = fetch(url, headers={"Range": f"bytes={start}-{end}"})
    # Without a 206 the server would be sending the whole ZIP (up to 80 MB).
    require(res.status_code == 206, f"Range not honored by {url}")
    return res.content


def read_from_zip(url: str, filename: str) -> str:
    """Read one file inside a remote ZIP without downloading the rest."""
    total = int(fetch(url, method="HEAD").headers["content-length"])
    tail_start = max(0, total - 65_536)
    tail = _range(url, tail_start, total - 1)
    end = tail.rfind(b"PK\x05\x06")
    require(end >= 0, f"Invalid ZIP: {url}")
    entries = struct.unpack_from("<H", tail, end + 10)[0]
    p = struct.unpack_from("<I", tail, end + 16)[0] - tail_start
    for _ in range(entries):
        name_len, extra_len, comment_len = struct.unpack_from("<HHH", tail, p + 28)
        if tail[p + 46 : p + 46 + name_len].decode().endswith(filename):
            method = struct.unpack_from("<H", tail, p + 10)[0]
            size = struct.unpack_from("<I", tail, p + 20)[0]
            start = struct.unpack_from("<I", tail, p + 42)[0]
            local_name, local_extra = struct.unpack_from("<HH", _range(url, start, start + 29), 26)
            data = start + 30 + local_name + local_extra
            body = _range(url, data, data + size - 1)
            return (body if method == 0 else zlib.decompress(body, -15)).decode("utf-8-sig", errors="replace")
        p += 46 + name_len + extra_len + comment_len
    raise SourceError(f"{filename} is not in {url}")


# SICOP does not always escape quotes inside text, so a quote only closes a field right before a separator.
_FIELD = re.compile(r'(?:"((?:[^"]++|""|"(?![;,\r\n]|\Z))*+)"?)?([^;\n]*)([;\n]|\Z)')


def parse_csv(text: str) -> list[dict[str, str]]:
    rows: list[list[str]] = [[]]
    for m in _FIELD.finditer(text):
        quoted, rest, separator = m.groups()
        rows[-1].append((quoted or "").replace('""', '"') + rest.rstrip("\r"))
        if separator == "\n":
            rows.append([])
        elif not separator:
            break
    header, *body = rows
    complete = [r for r in body if len(r) == len(header)]
    broken = sum(len(r) > 1 for r in body) - len(complete)
    require(broken <= len(body) * 0.01, f"CSV with {broken} unreadable rows out of {len(body)}")
    return [dict(zip(header, r, strict=True)) for r in complete]


def normalize(rows: Iterable[dict[str, str]], seen: set[tuple[str, ...]]) -> Iterator[AwardLine]:
    """Clean rows, once each: the source sometimes repeats whole months."""
    for r in rows:
        # FECHA_ADJUD_FIRME is MM/DD/YYYY. The other dates are DD/MM/YYYY.
        d = re.match(r"(\d\d)/(\d\d)/(\d{4})", r["FECHA_ADJUD_FIRME"])
        try:
            monto = Decimal(r["MONTO_ADJU_LINEA_CRC"])
        except InvalidOperation:
            continue
        if not d or not monto > 0 or int(d[3]) < FIRST_YEAR:
            continue
        key = (r["NRO_SICOP"], r["LINEA"], r["CEDULA_PROVEEDOR"], r["PROD_ID"], r["MONTO_ADJU_LINEA"], d[0])
        if key in seen:
            continue
        seen.add(key)
        yield AwardLine(
            procedimiento=r["NUMERO_PROCEDIMIENTO"],
            descripcion=sentence(r["DESCR_PROCEDIMIENTO"])[:220],
            institucion_cedula=r["CEDULA"],
            institucion=readable(r["INSTITUCION"]),
            proveedor_cedula=r["CEDULA_PROVEEDOR"],
            proveedor=readable(r["NOMBRE_PROVEEDOR"]),
            tipo=sentence(r["TIPO_PROCEDIMIENTO"]),
            fecha=date(int(d[3]), int(d[1]), int(d[2])),
            monto=monto,
        )


def _month(month: str, latest: str) -> str | None:
    """The month's awards, or None when the newest month is not published yet."""
    try:
        return read_from_zip(f"{BASE}{month}.zip", "ProcedimientoAdjudicacion.csv")
    except httpx.HTTPStatusError as e:
        if month == latest and e.response.status_code == httpx.codes.NOT_FOUND:
            return None
        raise


def fetch_awards(today: date) -> list[AwardLine]:
    months = [
        f"{y}{m:02}"
        for y in range(FIRST_YEAR, today.year + 1)
        for m in range(1, 13)
        if (y, m) <= (today.year, today.month)
    ]
    seen: set[tuple[str, ...]] = set()
    lines: list[AwardLine] = []
    with ThreadPoolExecutor(6) as pool:
        for text in filter(None, pool.map(lambda m: _month(m, months[-1]), months)):
            lines.extend(normalize(parse_csv(text), seen))
    require(len(lines) > MIN_LINES, f"SICOP returned only {len(lines)} lines")
    return sorted(lines, key=lambda x: x.fecha)
