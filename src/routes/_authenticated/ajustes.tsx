import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { dailyRateQuery, useAccess } from "@/lib/parking";

export const Route = createFileRoute("/_authenticated/ajustes")({
  head: () => ({
    meta: [
      { title: "Ajustes — Pátio RSP" },
      { name: "description", content: "Valor da diária e equipe do estacionamento." },
      { property: "og:title", content: "Ajustes — Pátio RSP" },
      { property: "og:description", content: "Valor da diária e equipe do estacionamento." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AjustesPage,
});

function AjustesPage() {
  const access = useAccess();
  const queryClient = useQueryClient();
  const rate = useQuery(dailyRateQuery);
  const [rateInput, setRateInput] = useState("");
  const [busy, setBusy] = useState(false);

  const team = useQuery({
    queryKey: ["team"],
    enabled: access.data?.isAdmin === true,
    queryFn: async () => {
      const [profiles, roles] = await Promise.all([
        supabase.from("profiles").select("id, email, created_at").order("created_at").limit(200),
        supabase.from("user_roles").select("user_id, role").limit(500),
      ]);
      if (profiles.error) throw profiles.error;
      if (roles.error) throw roles.error;
      return profiles.data.map((p) => {
        const mine = roles.data.filter((r) => r.user_id === p.id).map((r) => r.role);
        return {
          ...p,
          status: mine.includes("admin") ? "admin" : mine.length ? "funcionario" : "pendente",
        };
      });
    },
  });

  useEffect(() => {
    if (rate.data !== undefined) setRateInput(rate.data.toFixed(2).replace(".", ","));
  }, [rate.data]);

  if (!access.data?.isAdmin) {
    return <p className="py-10 text-center text-muted-foreground">Só o administrador acessa os ajustes.</p>;
  }

  async function saveRate(e: FormEvent) {
    e.preventDefault();
    const value = Number(rateInput.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(value) || value < 0) {
      toast.error("Informe um valor válido.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("settings").update({ daily_rate: value }).eq("id", true);
    setBusy(false);
    if (error) {
      toast.error("Não foi possível salvar.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["daily-rate"] });
    toast.success("Diária atualizada. Vale para as próximas entradas.");
  }

  async function setMember(userId: string, allow: boolean) {
    setBusy(true);
    const { error } = allow
      ? await supabase.from("user_roles").insert({ user_id: userId, role: "funcionario" })
      : await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", "funcionario");
    setBusy(false);
    if (error) {
      toast.error("Não foi possível alterar o acesso.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["team"] });
    toast.success(allow ? "Acesso liberado." : "Acesso removido.");
  }

  return (
    <div className="space-y-8">
      <section className="rounded-lg bg-card p-4 shadow-card">
        <h2 className="text-2xl font-semibold uppercase">Valor da diária</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Veículos que já estão no pátio continuam com a diária da entrada.
        </p>
        <form onSubmit={saveRate} className="mt-4 flex items-end gap-3">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="rate">Diária (R$)</Label>
            <Input
              id="rate"
              inputMode="decimal"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              className="h-11 text-lg"
            />
          </div>
          <Button type="submit" disabled={busy} className="h-11">
            Salvar
          </Button>
        </form>
      </section>

      <section className="rounded-lg bg-card p-4 shadow-card">
        <h2 className="text-2xl font-semibold uppercase">Equipe</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Peça ao funcionário para criar uma conta; depois libere o acesso aqui.
        </p>
        {team.isLoading ? (
          <p className="mt-4 text-sm text-muted-foreground">Carregando…</p>
        ) : (
          <ul className="mt-4 divide-y">
            {(team.data ?? []).map((member) => (
              <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{member.email}</p>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    {member.status === "admin"
                      ? "Administrador"
                      : member.status === "funcionario"
                        ? "Funcionário"
                        : "Aguardando liberação"}
                  </p>
                </div>
                {member.status === "pendente" && (
                  <Button variant="signal" size="sm" disabled={busy} onClick={() => setMember(member.id, true)}>
                    Liberar
                  </Button>
                )}
                {member.status === "funcionario" && (
                  <Button variant="outline" size="sm" disabled={busy} onClick={() => setMember(member.id, false)}>
                    Remover
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
