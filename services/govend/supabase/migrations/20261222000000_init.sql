-- Own schema: Supabase's automatic REST API only exposes `public`, so all access goes through services/govend.
create schema crgov;
create extension if not exists unaccent with schema extensions;

create table crgov.instituciones (
  cedula text primary key,
  slug text not null unique,
  nombre text not null
);

create table crgov.proveedores (
  cedula text primary key, -- may belong to a person: never expose it in the API
  nombre text not null
);

-- Award lines grouped by procedure, supplier and date.
create table crgov.adjudicaciones (
  procedimiento text not null,
  proveedor_cedula text not null references crgov.proveedores,
  institucion_cedula text not null references crgov.instituciones,
  descripcion text not null,
  tipo text not null,
  fecha date not null,
  monto numeric(18, 2) not null check (monto > 0),
  lineas int not null
);
create index on crgov.adjudicaciones (institucion_cedula);

-- A contract is one procedure awarded to one supplier. Refreshed after each load.
create materialized view crgov.contratos as
select
  a.procedimiento,
  p.nombre as proveedor,
  i.slug,
  i.nombre as institucion,
  a.descripcion,
  a.tipo,
  a.fecha,
  a.monto,
  lower(extensions.unaccent(concat_ws(' ', p.nombre, i.nombre, a.descripcion, a.procedimiento))) as busqueda
from (
  select
    procedimiento,
    proveedor_cedula,
    (array_agg(institucion_cedula order by fecha desc, monto desc))[1] as institucion_cedula,
    (array_agg(descripcion order by fecha desc, monto desc))[1] as descripcion,
    (array_agg(tipo order by fecha desc, monto desc))[1] as tipo,
    max(fecha) as fecha,
    sum(monto) as monto
  from crgov.adjudicaciones
  group by procedimiento, proveedor_cedula
) a
join crgov.proveedores p on p.cedula = a.proveedor_cedula
join crgov.instituciones i on i.cedula = a.institucion_cedula;
create index on crgov.contratos (monto desc);
create index on crgov.contratos (slug, monto desc);

create table crgov.diputados (
  slug text primary key,
  nombre text not null,
  partido text not null,
  provincia text not null,
  profesion text,
  correo text,
  foto bytea
);

create table crgov.intervenciones (
  diputado text not null references crgov.diputados on delete cascade,
  mes text,
  url text not null
);

create table crgov.leyes (
  numero int primary key,
  titulo text not null,
  resumen text not null,
  vigencia text not null
);

create table crgov.vetos (
  expediente text primary key,
  fecha date not null,
  tema text,
  url text not null
);

create table crgov.jerarcas (
  grupo text not null,
  orden int not null,
  cargo text not null,
  nombre text not null,
  inicio text not null,
  final text,
  primary key (grupo, orden)
);

create table crgov.indicadores (
  clave text not null,
  anio int not null,
  valor double precision not null,
  primary key (clave, anio)
);

create table crgov.tipo_cambio (
  fecha date primary key,
  compra double precision not null,
  venta double precision not null
);

create table crgov.presupuestos (
  anio int primary key,
  ley text not null,
  fuente text not null,
  corrientes bigint not null,
  capital bigint not null,
  deuda bigint not null
);

create table crgov.presupuesto_instituciones (
  anio int not null references crgov.presupuestos on delete cascade,
  codigo text not null,
  nombre text not null,
  gastado bigint not null,
  autorizado bigint not null,
  aprobado bigint not null,
  primary key (anio, codigo)
);

-- Last result of each source. An error keeps the date of the last good update.
create table crgov.fuentes (
  clave text primary key,
  actualizado timestamptz,
  error text
);
