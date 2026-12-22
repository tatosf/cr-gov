from datetime import date
from decimal import Decimal

import httpx
import pytest
from sources import asamblea, sicop
from sources.asamblea import month_from_filename, parse_veto
from sources.gabinete import Official, parse_table
from sources.http import SourceError
from sources.sicop import normalize, parse_csv


def row(**extra):
    return {
        "NRO_SICOP": "1",
        "LINEA": "1",
        "CEDULA_PROVEEDOR": "3101",
        "PROD_ID": "9",
        "MONTO_ADJU_LINEA": "100",
        "MONTO_ADJU_LINEA_CRC": "100",
        "FECHA_ADJUD_FIRME": "11/09/2026",
        "NUMERO_PROCEDIMIENTO": "2026LD-1",
        "DESCR_PROCEDIMIENTO": "COMPRA DE BOTAS",
        "CEDULA": "4000",
        "INSTITUCION": "INSTITUTO DE PRUEBA",
        "NOMBRE_PROVEEDOR": "BOTAS CR SOCIEDAD ANONIMA",
        "TIPO_PROCEDIMIENTO": "LICITACIÓN MENOR",
        **extra,
    }


def test_csv_newlines_separators_and_unescaped_quotes():
    text = 'A;B\n"uno;\ndos";2\r\n"tubo de 3" de ancho";"4"\n"dice ""hola""";5\n;""\n'
    assert parse_csv(text) == [
        {"A": "uno;\ndos", "B": "2"},
        {"A": 'tubo de 3" de ancho', "B": "4"},
        {"A": 'dice "hola"', "B": "5"},
        {"A": "", "B": ""},
    ]


def test_awards_date_is_month_first_and_repeats_count_once():
    lines = list(normalize([row(), row(), row(LINEA="2", MONTO_ADJU_LINEA_CRC="50.5")], set()))
    assert [x.monto for x in lines] == [Decimal(100), Decimal("50.5")]
    assert lines[0].fecha == date(2026, 11, 9)
    assert lines[0].proveedor == "Botas CR S.A."
    assert lines[0].tipo == "Licitación menor"


def test_awards_skip_empty_amounts_and_dates():
    assert not list(normalize([row(MONTO_ADJU_LINEA_CRC=""), row(FECHA_ADJUD_FIRME="")], set()))


def test_cabinet_keeps_office_across_rowspan():
    wiki = """{|
|-
| rowspan="2" |[[Ministerio X|'''Salud''']]
|[[Archivo:a.jpg]]
|'''[[Ana Mora|Ana Mora Paz]]'''
|8 de mayo de 2026
|''30 de junio de 2026''
|-
|[[Archivo:b.jpg]]
|'''Luis Rojas'''<ref>x</ref>
|1 de julio de 2026
|''en el cargo''
|}"""
    assert parse_table(wiki) == [
        Official("Salud", "Ana Mora Paz", "8 de mayo de 2026", "30 de junio de 2026"),
        Official("Salud", "Luis Rojas", "1 de julio de 2026", None),
    ]


def test_assembly_data_that_only_exists_in_file_names():
    assert month_from_filename("Vargas Brenes, setiembre 2026") == "2026-09"
    assert month_from_filename("Nogui Acosta Jaen 06-26") == "2026-06"
    assert month_from_filename("Abril Gordienko López 08-26") == "2026-08"
    assert month_from_filename("Sin fecha") is None
    assert month_from_filename("Vargas Brenes, setiembre") is None, "never guess the year"
    path = "/glcp/vetos/Veto sobre el Expediente Legislativo 22.817 (Decreto N.°10706) Pensiones OIJ 06-05-2025.pdf"
    veto = parse_veto(path, "2025-05-07")
    assert (veto.expediente, veto.fecha, veto.tema) == ("22.817", "2025-05-06", "Pensiones OIJ")
    undated = parse_veto("/glcp/vetos/Veto sobre el expediente 24.037 (Decreto N°10868) Eventos.pdf", "2026-03-04T1")
    assert (undated.expediente, undated.fecha, undated.subido) == ("24.037", None, "2026-03-04")


def test_assembly_list_longer_than_one_page_fails(monkeypatch):
    page = httpx.Response(200, json={"value": [{}], "odata.nextLink": "https://x"})
    monkeypatch.setattr(asamblea, "fetch", lambda *_, **__: page)
    with pytest.raises(SourceError, match="more items"):
        asamblea._list("glcp", "vetos", top="1")


@pytest.mark.parametrize(
    ("missing", "status", "works"), [("202702", 404, True), ("202702", 403, False), ("202701", 404, False)]
)
def test_only_the_newest_month_may_be_missing(monkeypatch, missing, status, works):
    header = ";".join(row())
    values = ";".join(row(FECHA_ADJUD_FIRME="01/09/2027").values())

    def read(url, _):
        if missing in url:
            request = httpx.Request("GET", url)
            raise httpx.HTTPStatusError("x", request=request, response=httpx.Response(status, request=request))
        return f"{header}\n{values}"

    monkeypatch.setattr(sicop, "read_from_zip", read)
    monkeypatch.setattr(sicop, "MIN_LINES", 0)
    if works:
        assert len(sicop.fetch_awards(date(2027, 2, 1))) == 1
    else:
        with pytest.raises(httpx.HTTPStatusError):
            sicop.fetch_awards(date(2027, 2, 1))
