"""Yearly indicators (World Bank) and the exchange rate (Hacienda)."""

from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date

from .http import fetch, require

INDICATORS = {
    "crecimiento": "NY.GDP.MKTP.KD.ZG",
    "inflacion": "FP.CPI.TOTL.ZG",
    "desempleo": "SL.UEM.TOTL.ZS",
    "pobreza": "SI.POV.NAHC",
    "desigualdad": "SI.POV.GINI",
    "homicidios": "VC.IHR.PSRC.P5",
    "educacion": "SE.XPD.TOTL.GD.ZS",
    "salud": "SH.XPD.CHEX.GD.ZS",
}


@dataclass(frozen=True)
class ExchangeRate:
    fecha: date
    compra: float
    venta: float


def _series(code: str) -> dict[int, float]:
    res = fetch(
        f"https://api.worldbank.org/v2/country/CRI/indicator/{code}",
        params={"format": "json", "per_page": "100", "date": "2000:2100"},
    )
    points = {int(d["date"]): round(d["value"], 2) for d in res.json()[1] if d["value"] is not None}
    require(len(points) >= 5, f"World Bank: {code} returned {len(points)} years")
    return points


def fetch_indicators() -> dict[str, dict[int, float]]:
    with ThreadPoolExecutor(4) as pool:
        return dict(zip(INDICATORS, pool.map(_series, INDICATORS.values()), strict=True))


def fetch_exchange_rate() -> ExchangeRate:
    """Hacienda only gives today's value; history builds up one reading per run."""
    usd = fetch("https://api.hacienda.go.cr/indicadores/tc").json()["dolar"]
    rate = ExchangeRate(date.fromisoformat(usd["venta"]["fecha"][:10]), usd["compra"]["valor"], usd["venta"]["valor"])
    require(200 < rate.venta < 1500 and rate.compra > 200, f"Exchange rate out of range: {rate.venta}")
    return rate
