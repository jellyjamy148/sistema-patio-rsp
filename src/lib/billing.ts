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

/** Somente os dias do mês selecionado, incluindo estadias abertas, sem dias futuros. */
export function calculateMonthlyCharge(
  entry: Date,
  exit: Date | null,
  dailyRate: number,
  year: number,
  month: number,
  now: Date = new Date(),
) {
  const { start, end } = monthRange(year, month);
  const firstDay = Math.max(dayNumber(entry), dayNumber(start));
  const lastDay = Math.min(
    exit ? dayNumber(exit) : dayNumber(now),
    dayNumber(now),
    dayNumber(end) - 1,
  );
  const days = Math.max(0, lastDay - firstDay + 1);
  return { days, amount: Math.round(days * dailyRate * 100) / 100 };
}

type ClosingSource = { entry_at: string; exit_at: string | null; daily_rate: number };
export type MonthlyClosingStay<T extends ClosingSource = ClosingSource> = T & {
  closing_days: number;
  closing_amount: number;
};

/** Projeção para tela e planilha: preserva os valores originais da estadia. */
export function monthlyClosingStays<T extends ClosingSource>(
  stays: ReadonlyArray<T>,
  year: number,
  month: number,
  now: Date = new Date(),
): MonthlyClosingStay<T>[] {
  return stays.map((stay) => {
    const charge = calculateMonthlyCharge(
      new Date(stay.entry_at),
      stay.exit_at ? new Date(stay.exit_at) : null,
      Number(stay.daily_rate),
      year,
      month,
      now,
    );
    return { ...stay, closing_days: charge.days, closing_amount: charge.amount };
  }).filter((stay) => stay.closing_days > 0);
}

/** Fechamento: soma apenas as diárias e os valores do mês selecionado. */
export function summarizeClosing(
  stays: ReadonlyArray<{ closing_days: number; closing_amount: number }>,
) {
  const days = stays.reduce((sum, s) => sum + s.closing_days, 0);
  const cents = stays.reduce((sum, s) => sum + Math.round(s.closing_amount * 100), 0);
  return { vehicles: stays.length, days, amount: cents / 100 };
}
