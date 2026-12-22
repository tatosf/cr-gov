-- Some veto files do not say their date. Keep the upload date apart instead of passing it off as the veto's.
alter table crgov.vetos alter column fecha drop not null;
alter table crgov.vetos add column subido date;
update crgov.vetos set subido = fecha;
alter table crgov.vetos alter column subido set not null;
