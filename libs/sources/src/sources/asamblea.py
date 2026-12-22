"""Asamblea Legislativa, through its public SharePoint lists."""

import io
import logging
import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Any
from urllib.parse import quote

import httpx
from PIL import Image, ImageOps

from .http import SourceError, fetch, require
from .text import plain, sentence, slug

log = logging.getLogger(__name__)

SITE = "https://www.asamblea.go.cr"
FIRST_LAW = 10949  # first law after 1 May 2026
MONTHS = "enero febrero marzo abril mayo junio julio agosto setiembre octubre noviembre diciembre".split()


@dataclass(frozen=True)
class Speech:
    mes: str | None
    url: str


@dataclass(frozen=True)
class Deputy:
    slug: str
    nombre: str
    partido: str
    provincia: str
    profesion: str | None
    correo: str | None
    foto: bytes | None  # None when the download failed: keep the previous one
    intervenciones: list[Speech]


@dataclass(frozen=True)
class Law:
    numero: int
    titulo: str
    resumen: str
    vigencia: str


@dataclass(frozen=True)
class Veto:
    expediente: str
    fecha: str | None  # None when the file does not say it
    subido: str
    tema: str | None
    url: str


@dataclass(frozen=True)
class Assembly:
    diputados: list[Deputy]
    leyes: list[Law]
    vetos: list[Veto]


def _list(site: str, title: str, **query: str) -> list[dict[str, Any]]:
    res = fetch(
        f"{SITE}/{site}/_api/web/lists/getbytitle('{title}')/items",
        params={f"${k}": v for k, v in query.items()},
        headers={"Accept": "application/json;odata=nometadata"},
    )
    body = res.json()
    require("odata.nextLink" not in body, f"{title} has more items than we asked for")
    items: list[dict[str, Any]] = body["value"]
    return items


def _link(path: str) -> str:
    return SITE + quote(path, safe="/()'!*,;:@&=+$")


def _stem(path: str) -> str:
    return re.sub(r"\.\w+$", "", path.rsplit("/", 1)[-1])


def month_from_filename(name: str) -> str | None:
    """'…, Setiembre 2026' or '… 09-26' -> '2026-09'."""
    n = name.lower().replace("septiembre", "setiembre")
    # Numeric date first: one deputy is called Abril.
    if m := re.search(r"(\d\d)-(\d\d)$", n):
        return f"20{m[2]}-{m[1]}"
    month = next((i for i, m in enumerate(MONTHS, 1) if m in n), None)
    year = re.search(r"20\d\d", n)
    return f"{year[0]}-{month:02}" if month and year else None


def parse_veto(path: str, created: str) -> Veto:
    """Vetoes only exist as PDFs: file number, date and topic come from the file name."""
    name = _stem(path).replace("_", " ")
    d = re.search(r"(\d{1,2})-(\d{1,2})-(20\d\d)", name)
    number = re.search(r"\b(\d{2})\.?(\d{3})\b", name)
    topic = re.sub(r"^.*?expediente\s*(legislativo)?\s*(N\.?°)?\s*[\d.]+", "", name, count=1, flags=re.I)
    topic = re.sub(r"\(?Decreto\s*(N\.?\s?°\.?)?\s*[\d.]+\s*[,)]?", "", topic, count=1, flags=re.I)
    topic = re.sub(r"\d{1,2}-\d{1,2}-20\d\d.*$", "", topic)
    topic = " ".join(re.sub(r"[()]", " ", topic).split())
    return Veto(
        expediente=f"{number[1]}.{number[2]}" if number else "",
        fecha=f"{d[3]}-{int(d[2]):02}-{int(d[1]):02}" if d else None,
        subido=created[:10],
        tema=topic[:1].upper() + topic[1:] or None,
        url=_link(path),
    )


def when(veto: Veto) -> str:
    return veto.fecha or veto.subido


def _photo(url: str | None) -> bytes | None:
    if not url:
        return None
    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(fetch(url).content)))
        img = ImageOps.fit(img.convert("RGB"), (320, 400), centering=(0.5, 0))
    except (httpx.HTTPError, SourceError, OSError) as e:  # a missing photo must not stop the update
        log.warning("Photo %s: %s", url, e)
        return None
    out = io.BytesIO()
    img.save(out, "WEBP", quality=75)
    return out.getvalue()


def fetch_assembly() -> Assembly:
    with ThreadPoolExecutor(4) as pool:
        people = pool.submit(
            _list,
            "Diputados",
            "Diputados_y_Diputadas_2026_2030",
            select="Id,Title,Foto,Partido,Provincia,Profesion,EmailOficial,Activo",
            top="200",
        )
        speeches = pool.submit(_list, "Diputados", "intervenciones_2026_2030", select="DiputadoId,FileRef", top="5000")
        laws = pool.submit(_list, "glcp", "res_de_leyes", orderby="Id desc", top="5000")
        vetoes = pool.submit(_list, "glcp", "vetos", select="FileRef,Created", top="500")
        active = [d for d in people.result() if d.get("Activo") is not False]
        require(50 <= len(active) <= 60, f"The Asamblea returned {len(active)} deputies")
        require(len(laws.result()) > 100, f"The Asamblea returned {len(laws.result())} laws")
        # Their server refuses to show photos on other websites, so we keep reduced copies.
        photos = list(pool.map(lambda d: _photo((d.get("Foto") or {}).get("Url")), active))

    def deputy(d: dict[str, Any], foto: bytes | None) -> Deputy:
        mine = [s["FileRef"] for s in speeches.result() if s["DiputadoId"] == d["Id"]]
        return Deputy(
            slug=slug(d["Title"]),
            nombre=d["Title"].strip(),
            partido=d["Partido"].strip(),
            provincia=d["Provincia"].strip(),
            profesion=re.sub(r"^Profesión\s+", "", d.get("Profesion") or "", flags=re.I).strip() or None,
            correo=(d.get("EmailOficial") or "").strip() or None,
            foto=foto,
            intervenciones=[Speech(month_from_filename(_stem(f)), _link(f)) for f in mine if re.search(r"\.\w+$", f)],
        )

    by_number: dict[int, Law] = {}
    for item in laws.result():
        try:
            number = int(item["Nombre_x0020_de_x0020_la_x0020_L"])
        except (TypeError, ValueError):
            continue
        if FIRST_LAW <= number < 20_000 and number not in by_number:
            by_number[number] = Law(
                numero=number,
                titulo=sentence(plain(item["Title"])),
                resumen=plain(item.get("Resumen_x0020_de_x0020_la_x0020_")),
                vigencia=plain(item.get("Observaciones")).replace("*", ""),
            )
    parsed = [parse_veto(v["FileRef"], v["Created"]) for v in vetoes.result()]
    recent = sorted((v for v in parsed if when(v) >= "2022-05-08"), key=when)
    require(all(v.expediente for v in recent), "A veto file has no file number")
    return Assembly(
        diputados=[deputy(d, foto) for d, foto in zip(active, photos, strict=True)],
        leyes=list(by_number.values()),
        vetos=list({v.expediente: v for v in recent}.values()),  # some were uploaded twice
    )
