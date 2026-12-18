/** Formatação no padrão brasileiro, preservando a moeda original (USD). */

const usd = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD" });

export function formatMoney(value: number | null | undefined, currency = "USD"): string {
  if (value === null || value === undefined) return "Não informado";
  if (currency !== "USD") {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(value).replace(/\u00a0/g, " ");
  }
  // pt-BR + USD => "US$ 110,00"
  return usd.format(value).replace(/\u00a0/g, " ");
}

/** "2026-12-15" -> "15/12/2026" (sem fuso horário, para não deslocar o dia). */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function formatPeriod(start: string, end: string): string {
  return start === end ? formatDate(start) : `${formatDate(start)} a ${formatDate(end)}`;
}

export function plural(n: number, singular: string, pluralForm: string): string {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

// ---------- datas ISO puras (sem Date com fuso) ----------

export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function dateToIso(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const dt = isoToDate(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dateToIso(dt);
}

export function lastDayOfMonth(year: number, month1to12: number): string {
  const dt = new Date(Date.UTC(year, month1to12, 0));
  return dateToIso(dt);
}

export const MONTHS_PT = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function monthLabel(iso: string): string {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTHS_PT[m - 1]}/${y}`;
}
