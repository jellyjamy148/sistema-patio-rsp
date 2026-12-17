// Regras de cobrança: diária por dia do calendário, virando à meia-noite no fuso do pátio.
export const LOT_TIMEZONE = "America/Sao_Paulo";
export const DEFAULT_DAILY_RATE = 8.5;

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: LOT_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dayNumber(date: Date): number {
  const parts = dayFormatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return Math.round(Date.UTC(get("year"), get("month") - 1, get("day")) / 86_400_000);
}

/** Cada dia do calendário em que o veículo esteve no pátio conta uma diária. */
export function countDailies(entry: Date, exit: Date): number {
  return Math.max(1, dayNumber(exit) - dayNumber(entry) + 1);
}

export function calculateCharge(entry: Date, exit: Date, dailyRate: number) {
  const days = countDailies(entry, exit);
  return { days, amount: Math.round(days * dailyRate * 100) / 100 };
}

/** Mês do calendário no horário do pátio (Brasília, UTC-3 fixo): [start, end). */
export function monthRange(year: number, month: number): { start: Date; end: Date } {
  const iso = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}-01T00:00:00-03:00`;
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  return { start: new Date(iso(year, month)), end: new Date(iso(next.y, next.m)) };
}

/** Fechamento: soma veículos, diárias e valor das estadias já encerradas. */
export function summarizeClosing(
  stays: ReadonlyArray<{ days_charged: number | null; amount_due: number | null }>,
) {
  const days = stays.reduce((sum, s) => sum + (s.days_charged ?? 0), 0);
  const cents = stays.reduce((sum, s) => sum + Math.round(Number(s.amount_due ?? 0) * 100), 0);
  return { vehicles: stays.length, days, amount: cents / 100 };
}
