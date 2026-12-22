"""Cabinet, from Wikipedia: there is no official source a program can read."""

import re
from dataclasses import dataclass

from .http import fetch, require

PAGE = "Anexo:Gabinete_de_Laura_Fernández_Delgado"
SECTIONS = {
    "presidencia": ("== Presidencia ==", "== Gabinete ==", 3),
    "ministerios": ("=== Ministros ===", "=== Presidencias ejecutivas ===", 15),
    "autonomas": ("=== Presidencias ejecutivas ===", "=== Viceministerios ===", 15),
}


@dataclass(frozen=True)
class Official:
    cargo: str
    nombre: str
    inicio: str
    final: str | None


def _clean(s: str) -> str:
    s = re.sub(r"<ref[^>]*/>|<ref[\s\S]*?</ref>", "", s)
    s = re.sub(r"</?small>|'{2,}", "", s)
    s = re.sub(r"\[\[(?:Archivo|File):[^\]]*\]\]", "", s)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s)
    return " ".join(re.sub(r"\(Sin cartera\)", "", s, flags=re.I).split())


def parse_table(wiki: str) -> list[Official]:
    """Columns: office, photo, name, start, end. Respects rowspan."""
    out: list[Official] = []
    office, remaining = "", 0
    for block in re.split(r"\n\|-[^\n]*", wiki):
        cells = []
        for c in re.split(r"\n\|(?!\})", block)[1:]:
            attr = re.match(r'\s*((?:\w+="[^"]*"\s*)+)\|', c)
            cells.append((attr[1] if attr else "", c[attr.end() :] if attr else c))
        if len(cells) < 3:
            continue
        if remaining > 0:
            remaining -= 1
        else:
            attr, text = cells.pop(0)
            office = _clean(text)
            span = re.search(r'rowspan="(\d+)"', attr)
            remaining = int(span[1]) - 1 if span else 0
        name, start, end = (_clean(cells[i][1]) if i < len(cells) else "" for i in (1, 2, 3))
        if name and office:
            out.append(Official(office, name, start, end if re.match(r"\d", end) else None))
    return out


def fetch_cabinet() -> dict[str, list[Official]]:
    res = fetch("https://es.wikipedia.org/w/index.php", params={"title": PAGE, "action": "raw"})
    wiki = res.text.replace("\r", "")
    cabinet = {}
    for key, (start, end, minimum) in SECTIONS.items():
        i = wiki.find(start)
        j = wiki.find(end, i + len(start))
        require(i >= 0 and j > i, f"Wikipedia changed section {start}")
        cabinet[key] = parse_table(wiki[i:j])
        require(len(cabinet[key]) >= minimum, f"{key}: only {len(cabinet[key])} people")
    return cabinet
