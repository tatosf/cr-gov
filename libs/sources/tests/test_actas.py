from datetime import date

import pytest
from sources.actas import Names, announced_count, parse_act, parse_index
from sources.http import SourceError

DEPUTIES = [
    "Robert Junior Barrantes Camacho",
    "Mangell Mc Lean Villalobos",
    "José Miguel Villalobos Umaña",
    "José María Villalta Flórez-Estrada",
    "Diana Murillo Murillo",
    "Cindy Murillo Artavia",
    "Edgardo Araya Sibaja",
    "Kattia Calvo Cruz",
]
KEY = ("2026-2027", "Ordinaria", 9)


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        ("3. Roberth J. Barrantes Camacho", [0]),
        ("Edgardo Vinicio Araya Sibaja", [6]),
        ("Diana Murillo", [4]),
        ("osé Miguel Villalobos Umaña", [2]),
        ("28.Kathia Calvo Cruz", [7]),
        ("José María Villalta Flórez-Estrada José Miguel Villalobos Umaña Mangell Mc Lean Villalobos", [1, 2, 3]),
        ("Abrir puertas.", []),
        ("Tiene la palabra la diputada Diana Murillo Murillo", []),
        ("José", []),
    ],
)
def test_names_as_the_acts_write_them(line, expected):
    assert sorted(Names(DEPUTIES).read(line)) == sorted(DEPUTIES[i] for i in expected)


def act(*votes: str, spoken: str = "Un voto a favor, uno en contra. Rechazado.") -> list[str]:
    present = DEPUTIES
    lines = ["Acta de la sesión plenaria ordinaria N.º 9", "Diputados presentes", *present, "ÍNDICE"]
    lines += ["EXPEDIENTE N.º 25.754, PRESUPUESTO 2027", "EXPEDIENTE N.° 24.290, LEY DE JORNADAS 12"]
    for v in votes:
        lines += [spoken, "Lista de nombres", "Nombre Propuesta:", *v.split("|"), "Abrir puertas."]
    return lines


@pytest.fixture(autouse=True)
def small_chamber(monkeypatch):
    monkeypatch.setattr("sources.actas.MIN_PRESENT", 1)


def parse(lines):
    return parse_act(lines, KEY, date(2026, 5, 20), Names(DEPUTIES))


GOOD = (
    "MOCION EXP 24290|A Favor (Voto: 1)|Diana Murillo Murillo|En Contra (Voto: 1)|Kattia Calvo Cruz|"
    "No-Votación (Total: 0)"
)


def test_act():
    session = parse(act(GOOD))
    [vote] = session.votaciones
    assert len(session.presentes) == 8
    assert session.expedientes == {"24.290": "LEY DE JORNADAS"}, "a year at the end is not a page number"
    assert (vote.expediente, vote.resultado, vote.anuncio) == ("24.290", "Rechazado", None)
    assert (vote.a_favor, vote.en_contra, vote.sin_votar) == (["Diana Murillo Murillo"], ["Kattia Calvo Cruz"], [])


def test_list_that_contradicts_the_announcement_keeps_both():
    said = "Diecinueve a favor, treinta y cinco votos en contra. Rechazada."
    assert parse(act(GOOD, spoken=said)).votaciones[0].anuncio == said


def test_missing_names():
    unknown = GOOD.replace("No-Votación (Total: 0)", "No-Votación (Total: 2)")
    assert parse(act(unknown)).votaciones[0].sin_votar is None
    with pytest.raises(SourceError, match="A Favor 2, but 1 names"):
        parse(act(GOOD.replace("A Favor (Voto: 1)", "A Favor (Voto: 2)")))


def test_file_of_another_session_fails():
    with pytest.raises(SourceError, match="another act"):
        parse_act(act(GOOD), ("2026-2027", "Extraordinaria", 9), date(2026, 5, 20), Names(DEPUTIES))


def test_announced_count():
    assert announced_count("Treinta nueve en contra, cuatro a favor.", "en contra") == 39
    assert announced_count("Cincuenta votos en contra, uno a favor.", "a favor") == 1
    assert announced_count("Veintiún votos a favor, treinta en contra", "a favor") == 21
    assert announced_count("Veintiuno a favor, treinta en contra", "en contra") == 30
    assert announced_count("Rechazado.", "a favor") is None


def test_index_rows():
    cells = ("2026-2027-PLENARIO-SESION-111", "16-dic.-2026", "14:45", "ORDINARIA")
    row = "<tr>" + "".join(f"<td><font>{c}</font></td>" for c in cells) + "</tr>"
    assert parse_index(f"<table>{row}</table>") == [(("2026-2027", "Ordinaria", 111), date(2026, 12, 16))]
