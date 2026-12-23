import { describe, expect, it } from "vitest";

import {
  DEFAULT_DAILY_RATE,
  calculateCharge,
  calculateMonthlyCharge,
  countDailies,
  monthlyClosingStays,
  monthRange,
  summarizeClosing,
} from "@/lib/billing";

const sp = (iso: string) => new Date(`${iso}-03:00`);

describe("cobrança de diárias", () => {
  it("usa R$ 8,50 como diária padrão", () => {
    expect(DEFAULT_DAILY_RATE).toBe(8.5);
  });

  it("entrada e saída no mesmo dia contam 1 diária", () => {
    expect(countDailies(sp("2026-12-15T08:00"), sp("2026-12-15T19:30"))).toBe(1);
  });

  it("vira a diária à meia-noite, mesmo com poucos minutos de estadia", () => {
    expect(countDailies(sp("2026-12-15T23:50"), sp("2026-12-16T00:10"))).toBe(2);
  });

  it("não cobra diária extra antes da meia-noite, mesmo passando de 24 horas no calendário seguinte", () => {
    expect(countDailies(sp("2026-12-15T08:00"), sp("2026-12-16T23:00"))).toBe(2);
  });

  it("calcula o valor multiplicando as diárias pelo valor da diária", () => {
    expect(calculateCharge(sp("2026-12-15T10:00"), sp("2026-12-17T09:00"), 8.5)).toEqual({
      days: 3,
      amount: 25.5,
    });
  });

  it("fechamento do mês vai do dia 1 à virada do mês seguinte, no horário do pátio", () => {
    const { start, end } = monthRange(2026, 12);
    expect(start).toEqual(sp("2026-12-01T00:00"));
    expect(end).toEqual(sp("2027-01-01T00:00"));
    const saida = sp("2026-12-31T23:59");
    expect(saida >= start && saida < end).toBe(true);
    expect(sp("2027-01-01T00:00") < end).toBe(false);
  });

  it("fechamento soma veículos, diárias e valor das estadias do cliente", () => {
    expect(
      summarizeClosing([
        { closing_days: 3, closing_amount: 25.5 },
        { closing_days: 1, closing_amount: 8.5 },
        { closing_days: 2, closing_amount: 17 },
      ]),
    ).toEqual({ vehicles: 3, days: 6, amount: 51 });
  });
});
