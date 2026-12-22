"""National budget, extracted from the PDF of each year's budget law."""

import re
from dataclasses import dataclass
from typing import Any

import pymupdf

from .http import SourceError, fetch, require

# Each December: add the new law here.
LAWS = {
    2027: (
        "10.996",
        "https://www.asamblea.go.cr/glcp/Analisis_Presupuestario/Presupuesto%20Nacional/2027/Presupuesto%20Ordinario%202027%20Ley%2010.996/LEY%2010.996%20Presupuesto%20Ordinario%202027%20-%20EXP%2025.754.pdf",
    ),
}

_NUM = re.compile(r"^\d{1,3}(\.\d{3})*$")
_TITLE = re.compile(r"^\d\.\d\.\d\.\d\.(\d{3})\.000-(.+?)\s*$", re.M)
_MINOR = {"de", "la", "los", "las", "y", "e", "del"}


@dataclass(frozen=True)
class BudgetLine:
    codigo: str
    nombre: str
    gastado: int  # two years earlier
    autorizado: int  # previous year, as of August
    aprobado: int  # this law


@dataclass(frozen=True)
class Budget:
    anio: int
    ley: str
    fuente: str
    corrientes: int
    capital: int
    deuda: int
    instituciones: list[BudgetLine]


def _int(s: str) -> int:
    return int(s.replace(".", ""))


def _title(name: str) -> str:
    words = name.lower().split()
    return " ".join(w if i and w in _MINOR else w[0].upper() + w[1:] for i, w in enumerate(words))


def _triples(page: Any) -> list[list[int]]:
    """Rows with three aligned amounts: spent, authorized and approved."""
    rows: dict[int, list[tuple[float, int]]] = {}
    for x0, y0, _, _, word, *_ in page.get_text("words"):
        if _NUM.match(word) and x0 > 280:
            rows.setdefault(round(y0), []).append((x0, _int(word)))
    return [[v for _, v in sorted(r)] for _, r in sorted(rows.items()) if len(r) == 3]


def parse_budget(pdf: bytes, year: int, law: str, url: str) -> Budget:
    doc: Any = pymupdf.open(stream=pdf, filetype="pdf")
    names: dict[str, str] = {}
    totals: dict[str, int] = {}
    amounts: dict[str, list[int]] = {}
    for page in doc:
        text = page.get_text()
        if m := _TITLE.search(text):
            names.setdefault(m[1], " ".join(m[2].split()).rstrip("."))
            if t := re.search(r"([\d.]{9,})\s*\n\s*Totales", text):
                totals.setdefault(m[1], _int(t[1]))
        m = re.search(r"PP-(\d{3})-", text)
        # The first tables of a title may only add current spending: accept the
        # first row whose approved amount matches the title's total.
        if m and m[1] in totals and m[1] not in amounts and "GASTO DEVENGADO" in text:
            if row := next((r for r in _triples(page) if r[2] == totals[m[1]]), None):
                amounts[m[1]] = row
    missing = sorted(set(totals) - set(amounts))
    require(not missing, f"Budget titles without a totals row: {missing}")

    article1 = "\n".join(doc[i].get_text() for i in range(12)).split("Artículo 2")[0]
    income: list[int] = []
    for kind in ("INGRESOS CORRIENTES", "INGRESOS DE CAPITAL", "FINANCIAMIENTO"):
        m = re.search(rf"^{kind}\s*\n([\d.]+)$", article1, re.M)
        if m is None:
            raise SourceError(f"Budget law without {kind}")
        income.append(_int(m[1]))
    lines = [BudgetLine(c, _title(names[c]), *amounts[c]) for c in sorted(amounts)]
    spent, funded = sum(x.aprobado for x in lines), sum(income)
    require(spent == funded, f"Institutions add up to {spent}, but the law funds {funded}")
    current, capital, debt = income
    return Budget(year, law, url, current, capital, debt, lines)


def fetch_budget(year: int) -> Budget:
    law, url = LAWS[year]
    return parse_budget(fetch(url).content, year, law, url)
