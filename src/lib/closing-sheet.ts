import type { Row } from "write-excel-file/browser";

import { summarizeClosing, type MonthlyClosingStay } from "@/lib/billing";
import { formatDateTime, type Stay } from "@/lib/parking";

const MONEY = "#,##0.00";
const HEAD = { fontWeight: "bold", backgroundColor: "#DDE7DF" } as const;

/** Planilha .xlsx do fechamento mensal de um cliente. */
export async function buildClosingSheet(stays: MonthlyClosingStay<Stay>[], clientLabel: string, monthLabel: string) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const totals = summarizeClosing(stays);
  const rows: Row[] = [
    [{ value: `Fechamento — ${clientLabel}`, fontWeight: "bold", fontSize: 14 }],
    [{ value: `Pátio RSP · ${monthLabel}` }],
    [],
    ["Placa", "Modelo", "Cor", "Entrada", "Saída", "Diárias no mês", "Valor da diária (R$)", "Subtotal do mês (R$)"].map(
      (value) => ({ value, ...HEAD }),
    ),
    ...stays.map((s): Row => [
      s.plate,
      s.vehicle_model,
      s.color,
      formatDateTime(s.entry_at),
      s.exit_at ? formatDateTime(s.exit_at) : "Ainda no pátio",
      { value: s.closing_days, type: Number },
      { value: Number(s.daily_rate), type: Number, format: MONEY },
      { value: s.closing_amount, type: Number, format: MONEY },
    ]),
    [
      { value: "Total geral", fontWeight: "bold" },
      { value: `${totals.vehicles} veículo(s)`, fontWeight: "bold" },
      null,
      null,
      null,
      { value: totals.days, type: Number, fontWeight: "bold" },
      null,
      { value: totals.amount, type: Number, format: MONEY, fontWeight: "bold" },
    ],
  ];
  return writeXlsxFile(rows, {
    sheet: "Fechamento",
    columns: [12, 22, 14, 18, 18, 16, 20, 22].map((width) => ({ width })),
  }).toBlob();
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** No celular abre o compartilhamento (salvar em Arquivos); no computador baixa direto. */
export async function deliverFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  const touch = matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  downloadBlob(blob, filename);
}
