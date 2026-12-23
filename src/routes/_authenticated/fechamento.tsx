import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOT_TIMEZONE, monthlyClosingStays, summarizeClosing } from "@/lib/billing";
import { buildClosingSheet, deliverFile } from "@/lib/closing-sheet";
import {
  NO_CLIENT,
  NO_CLIENT_LABEL,
  clientsQuery,
  closingQuery,
  formatDateTime,
  formatMoney,
} from "@/lib/parking";

export const Route = createFileRoute("/_authenticated/fechamento")({
  head: () => ({
    meta: [
      { title: "Fechamento — Pátio RSP" },
      { name: "description", content: "Fechamento mensal das diárias por cliente, com planilha Excel." },
      { property: "og:title", content: "Fechamento — Pátio RSP" },
      {
        property: "og:description",
        content: "Fechamento mensal das diárias por cliente, com planilha Excel.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FechamentoPage,
});

const currentMonth = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: LOT_TIMEZONE, year: "numeric", month: "2-digit" })
    .format(new Date())
    .slice(0, 7);

function FechamentoPage() {
  const clients = useQuery(clientsQuery);
  const [clientId, setClientId] = useState("");
  const [month, setMonth] = useState(currentMonth);
  const [busy, setBusy] = useState(false);

  const selectedClient = clientId || clients.data?.[0]?.id || "";
  const [yearText = "", monthText = ""] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  const monthValid = year >= 2000 && monthNumber >= 1 && monthNumber <= 12;

  const closing = useQuery({
    ...closingQuery(selectedClient, year, monthNumber),
    enabled: selectedClient !== "" && monthValid,
  });

  const stays = monthValid ? monthlyClosingStays(closing.data ?? [], year, monthNumber) : [];
  const totals = summarizeClosing(stays);
  const clientLabel =
    selectedClient === NO_CLIENT
      ? NO_CLIENT_LABEL
      : (clients.data?.find((c) => c.id === selectedClient)?.name ?? "");
  const monthLabel = `${monthText}/${yearText}`;

  async function handleDownload() {
    setBusy(true);
    try {
      const blob = await buildClosingSheet(stays, clientLabel, monthLabel);
      await deliverFile(blob, `fechamento-${clientLabel.toLowerCase()}-${month}.xlsx`);
    } catch {
      toast.error("Não foi possível gerar a planilha.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 rounded-lg bg-card p-4 shadow-card">
        <div className="space-y-1.5">
          <Label htmlFor="closing-client">Cliente</Label>
          <select
            id="closing-client"
            value={selectedClient}
            onChange={(e) => setClientId(e.target.value)}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
          >
            {(clients.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={NO_CLIENT}>{NO_CLIENT_LABEL}</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="closing-month">Mês</Label>
          <Input
            id="closing-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-11"
          />
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Apenas as diárias de {monthLabel}, incluindo carros ainda no pátio. No mês atual,
        o cálculo vai até hoje; nos meses encerrados, até o último dia do mês ou a saída.
      </p>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg bg-card p-4 shadow-card">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Veículos</p>
          <p className="font-display text-3xl font-bold leading-none" data-testid="closing-vehicles">
            {totals.vehicles}
          </p>
        </div>
        <div className="rounded-lg bg-card p-4 shadow-card">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Diárias</p>
          <p className="font-display text-3xl font-bold leading-none" data-testid="closing-days">
            {totals.days}
          </p>
        </div>
        <div className="rounded-lg bg-card p-4 shadow-card">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Total</p>
          <p className="font-display text-3xl font-bold leading-none" data-testid="closing-total">
            {formatMoney(totals.amount)}
          </p>
        </div>
      </div>

      <Button
        variant="signal"
        className="h-12 w-full text-base"
        disabled={busy || !closing.isSuccess || stays.length === 0}
        onClick={handleDownload}
      >
        <Download /> Baixar planilha Excel
      </Button>

      {!monthValid ? (
        <p className="py-10 text-center text-muted-foreground">Escolha o mês do fechamento.</p>
      ) : closing.isLoading || clients.isLoading ? (
        <p className="py-10 text-center text-muted-foreground">Carregando…</p>
      ) : closing.isError || clients.isError ? (
        <p className="py-10 text-center text-destructive">Não foi possível carregar o fechamento.</p>
      ) : stays.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">
          Nenhuma diária de {clientLabel} em {monthLabel}.
        </p>
      ) : (
        <ul className="space-y-3">
          {stays.map((stay) => (
            <li
              key={stay.id}
              className="flex items-center justify-between gap-3 rounded-lg bg-card p-4 shadow-card"
            >
              <div className="min-w-0">
                <span className="plate text-xl">{stay.plate}</span>
                <p className="mt-2 text-xs text-muted-foreground">
                  {formatDateTime(stay.entry_at)} → {stay.exit_at ? formatDateTime(stay.exit_at) : "Ainda no pátio"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-display text-2xl font-bold leading-none">
                  {formatMoney(stay.closing_amount)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stay.closing_days} diárias no mês × {formatMoney(Number(stay.daily_rate))}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
