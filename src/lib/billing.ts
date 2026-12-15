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
