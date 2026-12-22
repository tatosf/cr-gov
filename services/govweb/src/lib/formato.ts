const num = (n: number, dec: number) =>
  (Math.abs(n) < 0.5 / 10 ** dec ? 0 : n).toLocaleString("es", { minimumFractionDigits: 0, maximumFractionDigits: dec, useGrouping: "always" } as Intl.NumberFormatOptions).replace("-", "−");

/** ₡12,42 billones · ₡445 mil millones · ₡3,2 millones */
export function colones(n: number): string {
  if (n >= 1e12) return `₡${num(n / 1e12, 2)}\u00a0billones`;
  if (n >= 1e9) return `₡${num(n / 1e9, n < 1e10 ? 1 : 0)} mil millones`;
  if (n >= 1e6) return `₡${num(n / 1e6, n < 1e7 ? 1 : 0)} millones`;
  return `₡${num(n, 0)}`;
}

/** $23,5 mil millones · $846 millones */
export const dolares = (n: number) => (n >= 1e9 ? `$${num(n / 1e9, 1)} mil millones` : n >= 1e6 ? `$${num(n / 1e6, 0)} millones` : `$${num(n, 0)}`);

export const numero = (n: number, dec = 0) => num(n, dec);
export const porcentaje = (parte: number, total: number, dec = 0) => `${num((parte / total) * 100, dec)}\u00a0%`;

const MESES = "enero febrero marzo abril mayo junio julio agosto setiembre octubre noviembre diciembre".split(" ");

/** "2026-11-09" → "9 de noviembre de 2026"; "2026-11" → "noviembre de 2026" */
export function fecha(iso: string, corta = false): string {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  const mes = corta ? MESES[m - 1].slice(0, 3) : MESES[m - 1];
  if (corta) return d ? `${d} ${mes} ${a}` : `${mes} ${a}`;
  return `${d ? `${d} de ` : ""}${mes} de ${a}`;
}

/** Costa Rican date of an instant: "2026-12-22T03:00:00Z" → "2026-12-21" */
export const dia = (instante: string) => new Date(instante).toLocaleDateString("sv-SE", { timeZone: "America/Costa_Rica" });

/** Lowercase without accents, to compare text when searching. */
export const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function csv(filas: Record<string, string | number>[]): string {
  const celda = (v: string | number) => {
    // Excel would run text starting with = + - @ as a formula.
    const s = typeof v === "string" && /^[=+\-@]/.test(v) ? `'${v}` : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\ufeff" + [Object.keys(filas[0]).join(","), ...filas.map((f) => Object.values(f).map(celda).join(","))].join("\n") + "\n";
}

const PROPIOS = "Costa Rica|República|Alajuela|Belén|Heredia|Cartago|Limón|Puntarenas|Guanacaste|San José|Arenal|Uruguay|Chile|El Salvador|Francia|Estados Unidos|Asamblea Legislativa|Poder Judicial|Constitución Política|Código de Comercio|Código Penal|Código Civil|Gobierno|Plenario|JAPDEVA|FODEMIPYME|FONASCAFÉ|DEPA|BIRF|ICE|CCSS|INS|IVA|TRP|IMAS|INA|INVU|PANI|TRIBU-CR|Varablanca|San Carlos|Ministerio de Hacienda|Banco Central|II|III|IV|VI|VII|VIII|IX|XI|XII|XIII".split("|");

/** The Assembly writes the titles of bills in capitals; this makes them readable. Downloads keep the original. */
export function titulo(texto: string): string {
  if (texto !== texto.toUpperCase()) return texto;
  let t = texto.toLowerCase().replace(/^["“\s]+|["”.\s]+$/g, "");
  for (const p of PROPIOS) t = t.replace(new RegExp(`(?<![\\p{L}])${p.toLowerCase()}(?![\\p{L}])`, "gu"), p);
  return t.charAt(0).toUpperCase() + t.slice(1);
}
