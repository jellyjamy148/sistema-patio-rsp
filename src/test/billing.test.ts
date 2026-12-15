import { describe, expect, it } from "vitest";

import { DEFAULT_DAILY_RATE, calculateCharge, countDailies } from "@/lib/billing";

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
});
