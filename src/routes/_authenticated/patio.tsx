import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { useState } from "react";

import { ClientBadge, ClientFilter } from "@/components/client-filter";
import { NewEntryDialog } from "@/components/new-entry-dialog";
import { StayDialog } from "@/components/stay-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { calculateCharge } from "@/lib/billing";
import {
  ALL_CLIENTS,
  clientName,
  clientsQuery,
  dailyRateQuery,
  formatDateTime,
  formatMoney,
  matchesClient,
  normalizePlate,
  openStaysQuery,
} from "@/lib/parking";

export const Route = createFileRoute("/_authenticated/patio")({
  head: () => ({
    meta: [
      { title: "Pátio — Pátio RSP" },
      { name: "description", content: "Veículos estacionados agora e valor das diárias." },
      { property: "og:title", content: "Pátio — Pátio RSP" },
      { property: "og:description", content: "Veículos estacionados agora e valor das diárias." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PatioPage,
});

function PatioPage() {
  const stays = useQuery(openStaysQuery);
  const rate = useQuery(dailyRateQuery);
  const clients = useQuery(clientsQuery);
  const [clientFilter, setClientFilter] = useState(ALL_CLIENTS);
  const [search, setSearch] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const now = new Date();
  const list = (stays.data ?? []).filter(
    (s) => s.plate.includes(search) && matchesClient(s, clientFilter),
  );
  const selected = stays.data?.find((s) => s.id === selectedId) ?? null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-card p-4 shadow-card">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">No pátio</p>
          <p className="font-display text-5xl font-bold leading-none">{stays.data?.length ?? "–"}</p>
        </div>
        <div className="rounded-lg bg-card p-4 shadow-card">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Diária</p>
          <p className="font-display text-5xl font-bold leading-none">
            {rate.data !== undefined ? formatMoney(rate.data) : "–"}
          </p>
        </div>
      </div>

      <Button variant="signal" className="h-14 w-full text-lg" onClick={() => setNewOpen(true)}>
        <Plus /> Registrar entrada
      </Button>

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
        <p className="py-10 text-center text-destructive">Não foi possível carregar os veículos.</p>
      ) : list.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">
          {search || clientFilter !== ALL_CLIENTS
            ? "Nenhum veículo encontrado."
            : "Nenhum veículo no pátio."}
        </p>
      ) : (
        <ul className="space-y-3">
          {list.map((stay) => {
            const charge = calculateCharge(new Date(stay.entry_at), now, Number(stay.daily_rate));
            return (
              <li key={stay.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(stay.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg bg-card p-4 text-left shadow-card transition-transform active:scale-[0.99]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="plate text-2xl">{stay.plate}</span>
                      <ClientBadge name={clientName(clients.data, stay.client_id)} />
                    </div>
                    <p className="mt-2 truncate text-sm">
                      {[stay.vehicle_model, stay.color].filter(Boolean).join(" · ") || "Sem descrição"}
                    </p>
                    <p className="text-xs text-muted-foreground">Entrada {formatDateTime(stay.entry_at)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-2xl font-bold leading-none">{formatMoney(charge.amount)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {charge.days} {charge.days === 1 ? "diária" : "diárias"}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <NewEntryDialog open={newOpen} onOpenChange={setNewOpen} />
      <StayDialog stay={selected} onClose={() => setSelectedId(null)} />
    </div>
  );
}
