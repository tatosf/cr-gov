-- Attendance and votes from the plenary acts. Each act is read once.
-- `id` is the deputy's id in the Assembly's list: the slug stays the same if the spelling of a name changes.
-- Deputies are never deleted, because the acts keep mentioning those who leave. The next update fills them in again.
delete from crgov.diputados;
alter table crgov.diputados
  drop column foto,
  add column id int not null unique,
  add column activo boolean not null default true;

create table crgov.sesiones (
  id text primary key,
  legislatura text not null,
  tipo text not null,
  numero int not null,
  fecha date not null,
  presentes text[] not null,
  unique (legislatura, tipo, numero)
);

create table crgov.votaciones (
  sesion text not null references crgov.sesiones on delete cascade,
  orden int not null,
  propuesta text not null,
  expediente text,
  resultado text,
  anuncio text, -- what the chair announced, only when its count differs from the list
  a_favor text[] not null,
  en_contra text[] not null,
  sin_votar text[], -- null: the act gives the total but not the names
  primary key (sesion, orden)
);

-- Acts sometimes print the wrong title, so each one is kept and the most frequent is shown.
create table crgov.expedientes (
  sesion text not null references crgov.sesiones on delete cascade,
  numero text not null,
  titulo text not null,
  primary key (sesion, numero)
);

