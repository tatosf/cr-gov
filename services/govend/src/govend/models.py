"""API responses. packages/api-client generates its TypeScript types from these."""

from datetime import date, datetime

from pydantic import BaseModel


class Contrato(BaseModel):
    procedimiento: str
    descripcion: str
    institucion: str
    slug: str
    proveedor: str
    tipo: str
    fecha: date
    monto: int


class Contratos(BaseModel):
    total: int
    contratos: list[Contrato]


class Monto(BaseModel):
    nombre: str
    monto: int


class MontoAnual(BaseModel):
    anio: int
    monto: int


class Mes(BaseModel):
    mes: str
    monto: int
    lineas: int


class InstitucionResumen(BaseModel):
    slug: str
    cedula: str
    nombre: str
    total: int
    anios: list[MontoAnual]


class Compras(BaseModel):
    ultima_adjudicacion: date
    total_proveedores: int
    meses: list[Mes]
    instituciones: list[InstitucionResumen]
    proveedores: list[Monto]


class Institucion(BaseModel):
    slug: str
    nombre: str
    total: int
    anios: list[MontoAnual]
    tipos: list[Monto]
    proveedores: list[Monto]


class Intervencion(BaseModel):
    mes: str | None
    url: str


class Diputado(BaseModel):
    slug: str
    nombre: str
    partido: str
    provincia: str
    profesion: str | None
    correo: str | None
    tiene_foto: bool
    intervenciones: list[Intervencion]


class Ley(BaseModel):
    numero: int
    titulo: str
    resumen: str
    vigencia: str


class Veto(BaseModel):
    expediente: str
    fecha: date | None
    subido: date
    tema: str | None
    url: str


class Asamblea(BaseModel):
    diputados: list[Diputado]
    leyes: list[Ley]
    vetos: list[Veto]


class Jerarca(BaseModel):
    grupo: str
    cargo: str
    nombre: str
    inicio: str
    final: str | None


class Punto(BaseModel):
    anio: int
    valor: float


class TipoCambio(BaseModel):
    fecha: date
    compra: float
    venta: float


class Economia(BaseModel):
    indicadores: dict[str, list[Punto]]
    tipo_cambio: list[TipoCambio]


class PresupuestoInstitucion(BaseModel):
    codigo: str
    nombre: str
    gastado: int
    autorizado: int
    aprobado: int


class Presupuesto(BaseModel):
    anio: int
    ley: str
    fuente: str
    corrientes: int
    capital: int
    deuda: int
    instituciones: list[PresupuestoInstitucion]


class Fuente(BaseModel):
    clave: str
    actualizado: datetime | None
    error: str | None
