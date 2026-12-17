import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";

import { ClientBadge, ClientFilter } from "@/components/client-filter";
import { StayDialog } from "@/components/stay-dialog";
import { Input } from "@/components/ui/input";
import {
  ALL_CLIENTS,
  clientName,
  clientsQuery,
  closedStaysQuery,
  formatDateTime,
  formatMoney,
  matchesClient,
  normalizePlate,
} from "@/lib/parking";

export const Route = createFileRoute("/_authenticated/historico")({
  head: () => ({
    meta: [
      { title: "Histórico — Pátio RSP" },
      { name: "description", content: "Estadias encerradas e valores cobrados." },
      { property: "og:title", content: "Histórico — Pátio RSP" },
      { property: "og:description", content: "Estadias encerradas e valores cobrados." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: HistoricoPage,
});

function HistoricoPage() {
  const stays = useQuery(closedStaysQuery);
  const clients = useQuery(clientsQuery);
  const [clientFilter, setClientFilter] = useState(ALL_CLIENTS);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const list = (stays.data ?? []).filter(
    (s) => s.plate.includes(search) && matchesClient(s, clientFilter),
  );
  const total = list.reduce((sum, s) => sum + Number(s.amount_due ?? 0), 0);
  const selected = stays.data?.find((s) => s.id === selectedId) ?? null;

  return (
    <div className="space-y-5">
      <div className="rounded-lg bg-card p-4 shadow-card">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Total das {list.length} estadias listadas
        </p>
        <p className="font-display text-5xl font-bold leading-none">{formatMoney(total)}</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Buscar placa"
          placeholder="Buscar placa"
          value={search}
          onChange={(e) => setSearch(normalizePlate(e.target.value))}
          className="h-11 pl-9"
        />
      </div>

      <ClientFilter value={clientFilter} onChange={setClientFilter} />

      {stays.isLoading ? (
        <p className="py-10 text-center text-muted-foreground">Carregando…</p>
      ) : stays.isError ? (
        <p className="py-10 text-center text-destructive">Não foi possível carregar o histórico.</p>
      ) : list.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">Nenhuma estadia encerrada.</p>
      ) : (
        <ul className="space-y-3">
          {list.map((stay) => (
            <li key={stay.id}>
              <button
                type="button"
                onClick={() => setSelectedId(stay.id)}
                className="flex w-full items-center justify-between gap-3 rounded-lg bg-card p-4 text-left shadow-card"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="plate text-xl">{stay.plate}</span>
                    <ClientBadge name={clientName(clients.data, stay.client_id)} />
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {formatDateTime(stay.entry_at)} → {stay.exit_at ? formatDateTime(stay.exit_at) : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-2xl font-bold leading-none">
                    {formatMoney(Number(stay.amount_due ?? 0))}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {stay.days_charged} {stay.days_charged === 1 ? "diária" : "diárias"}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <StayDialog stay={selected} onClose={() => setSelectedId(null)} />
    </div>
  );
}
