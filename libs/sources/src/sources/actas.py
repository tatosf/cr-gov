"""Plenary acts of the Asamblea: who attended each session and how each deputy voted.

They are Word files in the Assembly's legislative system, listed newest first on an ASP.NET page. Every step of that
page is a form post that carries the hidden fields of the previous answer.
"""

import html
import io
import re
import zipfile
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date
from difflib import SequenceMatcher
from xml.etree import ElementTree

from .http import fetch, require
from .text import collapse, fold

INDEX = "https://consultassil3.asamblea.go.cr/frmConsultaActasPlenario.aspx"
GRID = "ctl00$ContentPlaceHolder1$grvActasPlenario"
FIRST_YEAR = 2026  # legislature of 2026-2030
MIN_PRESENT = 20
MONTHS = "ene feb mar abr may jun jul ago sep oct nov dic".split()

_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
_TEXT = {f"{_W}br": "\n", f"{_W}tab": " "}
_UNITS = (
    "cero un dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete "
    "dieciocho diecinueve veinte veintiun veintidos veintitres veinticuatro veinticinco veintiseis veintisiete "
    "veintiocho veintinueve"
).split()
_TENS = {"treinta": 30, "cuarenta": 40, "cincuenta": 50}
_NUMBER = rf"(?:(?P<ten>{'|'.join(_TENS)})(?: y)?\b ?)?(?P<unit>(?:{'|'.join(reversed(_UNITS))})o?\b)?"
_LIST = re.compile(r"(A Favor|En Contra|No-Votación) \((?:Voto|Total): (\d+)\)$")


@dataclass(frozen=True)
class Vote:
    propuesta: str
    expediente: str | None
    resultado: str | None  # as announced; None when the act does not say it right before the list
    anuncio: str | None  # the announcement, only when its count differs from the list
    a_favor: list[str]
    en_contra: list[str]
    sin_votar: list[str] | None  # None when the act gives the total but not the names


@dataclass(frozen=True)
class Session:
    legislatura: str
    tipo: str
    numero: int
    fecha: date
    presentes: list[str]
    votaciones: list[Vote]
    expedientes: dict[str, str]  # titles of the bills in the table of contents


type Key = tuple[str, str, int]


def paragraphs(docx: bytes) -> list[str]:
    root = ElementTree.fromstring(zipfile.ZipFile(io.BytesIO(docx)).read("word/document.xml"))
    lines: list[str] = []
    for p in root.iter(f"{_W}p"):
        text = "".join(_TEXT.get(e.tag, "") or (e.text or "" if e.tag == f"{_W}t" else "") for e in p.iter())
        lines += [collapse(x) for x in text.split("\n")]
    return [x for x in lines if x]


class Names:
    """Finds deputies in the acts, which shorten names, misspell some and at times put several on one line."""

    def __init__(self, deputies: list[str]) -> None:
        self._folded = {fold(collapse(d)): d for d in deputies}
        self._patterns = {}
        for name, deputy in self._folded.items():
            first, *_, last, second = name.split()
            middle = r"(?:[\w.]+ ){0,2}?"
            self._patterns[deputy] = re.compile(
                rf"\b{re.escape(first)}\w? {middle}{re.escape(last)} {re.escape(second)}\b"
            )

    def read(self, line: str) -> list[str]:
        """The deputies in a line that holds nothing else, or an empty list."""
        text = re.sub(r"^\d+\.\s*", "", fold(line))
        found = []
        rest = text
        for deputy, pattern in self._patterns.items():
            rest, n = pattern.subn("", rest)
            found += [deputy] * n
        if found and not rest.strip():
            return found
        close = [d for name, d in self._folded.items() if name.startswith(text) and " " in text] or [
            d for name, d in self._folded.items() if SequenceMatcher(None, name, text).ratio() > 0.88
        ]
        return close if len(close) == 1 else []


def _attendance(lines: list[str], names: Names) -> list[str]:
    require("Diputados presentes" in lines, "The act has no list of present deputies")
    present: list[str] = []
    for line in lines[lines.index("Diputados presentes") + 1 :]:
        if fold(line) == "indice":
            break
        found = names.read(line)
        require(bool(found), f"Unknown deputy in the attendance list: {line[:80]}")
        present += found
    require(len(present) == len(set(present)), "A deputy appears twice in the attendance list")
    require(len(present) >= MIN_PRESENT, f"Only {len(present)} deputies in the attendance list")
    return present


def _announced(lines: list[str]) -> str | None:
    """'Veintiocho en contra, veintiuno a favor. Rechazado.' -> 'Rechazado'."""
    spoken = [x for x in lines if not re.match(r"L?ista de nombres", x)]
    words = set(re.findall(r"aprobad|rechazad", spoken[-1].lower())) if spoken else set()
    return {"aprobad": "Aprobado", "rechazad": "Rechazado"}[words.pop()] if len(words) == 1 else None


def announced_count(text: str, side: str) -> int | None:
    """('Treinta y nueve en contra, cuatro a favor.', 'en contra') -> 39"""
    found = [m for m in re.finditer(rf"\b{_NUMBER}(?: ?votos?)? ?{side}", fold(text)) if m["ten"] or m["unit"]]
    if not found:
        return None
    ten, unit = found[-1]["ten"], found[-1]["unit"]
    word = unit if unit in _UNITS else (unit or "")[:-1]
    return _TENS.get(ten, 0) + (_UNITS.index(word) if unit else 0)


def _different_count(lines: list[str], in_favor: int, against: int) -> str | None:
    """A few lists do not match what the chair announced, and one belongs to another vote. We cannot tell which is
    right, so the reader gets both."""
    text = next((x for x in reversed(lines) if re.search("a favor|en contra", x)), "")
    counts = ((announced_count(text, "a favor"), in_favor), (announced_count(text, "en contra"), against))
    differs = any(said is not None and said != listed for said, listed in counts)
    return text.rsplit("votación. ", 1)[-1] if differs else None


def _vote(before: list[str], lines: list[str], names: Names) -> Vote:
    """`lines` starts after 'Nombre Propuesta:'."""
    start = next(i for i, x in enumerate(lines) if _LIST.match(x))
    title = collapse(" ".join(lines[:start]))
    groups: dict[str, list[str] | None] = {}
    i = start
    for expected in ("A Favor", "En Contra", "No-Votación"):
        header = _LIST.match(lines[i])
        require(header is not None and header[1] == expected, f"{title}: expected '{expected}', got '{lines[i][:80]}'")
        assert header
        i += 1
        people: list[str] = []
        while len(people) < int(header[2]) and i < len(lines) and (found := names.read(lines[i])):
            people += found
            i += 1
        omitted = expected == "No-Votación" and not people and int(header[2]) > 0
        require(omitted or len(people) == int(header[2]), f"{title}: {expected} {header[2]}, but {len(people)} names")
        groups[expected] = None if omitted else people
    everyone = [d for g in groups.values() for d in g or []]
    require(len(everyone) == len(set(everyone)), f"{title}: a deputy appears twice")
    number = re.search(r"\bEXP\D{0,6}(\d{2})\.?(\d{3})\b", title, re.I)
    return Vote(
        propuesta=title,
        expediente=f"{number[1]}.{number[2]}" if number else None,
        resultado=_announced(before),
        anuncio=_different_count(before, len(groups["A Favor"] or []), len(groups["En Contra"] or [])),
        a_favor=groups["A Favor"] or [],
        en_contra=groups["En Contra"] or [],
        sin_votar=groups["No-Votación"],
    )


def parse_act(lines: list[str], key: Key, day: date, names: Names) -> Session:
    kind, number = key[1], key[2]
    cover = fold(" ".join(lines[:12]))
    require(re.search(rf"{fold(kind)}\D{{0,8}}{number}\b", cover) is not None, f"{key}: the file is another act")
    starts = [i + 1 for i, x in enumerate(lines) if x.startswith("Nombre Propuesta")]
    headers = sum(1 for x in lines if _LIST.match(x))
    require(headers == 3 * len(starts), f"{key}: {len(starts)} votes but {headers} lists")
    titles: dict[str, str] = {}
    for line in lines:
        if m := re.match(
            r"EXPEDIENTE N\.\s?[º°]\s?(\d\d\.\d{3}),?\s+(.+?)\s+\d{1,3}$", line
        ):  # ends in the page number
            titles.setdefault(m[1], m[2])
    votes = [_vote(lines[max(0, i - 4) : i - 1], lines[i:], names) for i in starts]
    return Session(*key, day, _attendance(lines, names), votes, titles)


def _post(page: str, argument: str, **fields: str) -> bytes:
    hidden = re.findall(r'<input type="hidden" name="([^"]+)"[^>]*?value="([^"]*)"', page)
    data = {html.unescape(k): html.unescape(v) for k, v in hidden}
    return fetch(
        INDEX, method="POST", data={**data, "__EVENTTARGET": GRID, "__EVENTARGUMENT": argument, **fields}
    ).content


def parse_index(page: str) -> list[tuple[Key, date]]:
    rows = []
    for tr in page.split("<tr")[1:]:
        cells = [
            collapse(html.unescape(re.sub("<[^>]+>", " ", c))) for c in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)
        ]
        if cells and (m := re.fullmatch(r"(\d{4}-\d{4})-PLENARIO-SESION-(\d+)", cells[0])):
            day, month, year = re.split(r"\W+", cells[1])
            rows.append(((m[1], cells[3].capitalize(), int(m[2])), date(int(year), MONTHS.index(month) + 1, int(day))))
    return rows


def fetch_sessions(known: set[Key], deputies: list[str]) -> Iterator[Session]:
    """Sessions that are not in `known`. The page lists one year back from today."""
    names = Names(deputies)
    page = fetch(INDEX).text
    while True:
        rows = parse_index(page)
        require(bool(rows), "The list of plenary acts is empty")
        for i, (key, day) in enumerate(rows):
            if int(key[0][:4]) < FIRST_YEAR:
                return
            if key not in known:
                yield parse_act(paragraphs(_post(page, f"Select${i}")), key, day, names)
        if "Page$Next" not in html.unescape(page):
            return
        page = _post(page, "Page$Next").decode()
