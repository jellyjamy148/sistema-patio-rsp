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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<"admin" | "funcionario">("funcionario");

  const team = useQuery({
    queryKey: ["team"],
    enabled: access.data?.isAdmin === true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("login_users")
        .select("id, name, role, user_id")
        .order("sort")
        .order("name")
        .limit(100);
      if (error) throw error;
      return data;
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

  async function saveMember(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    const name = editName.trim();
    if (!name) {
      toast.error("Informe o nome.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.rpc("update_login_user", {
      _login_id: editingId,
      _name: name,
      _role: editRole,
    });
    setBusy(false);
    if (error) {
      toast.error(
        error.code === "23505" ? "Já existe um usuário com esse nome." : "Não foi possível salvar.",
      );
      return;
    }
    setEditingId(null);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["team"] }),
      queryClient.invalidateQueries({ queryKey: ["login-users"] }),
    ]);
    toast.success("Usuário atualizado.");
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
          Estes são os usuários que aparecem na tela de entrada. Você pode mudar o nome e o cargo
          dos demais; o seu próprio só outro administrador muda.
        </p>
        {team.isLoading ? (
          <p className="mt-4 text-sm text-muted-foreground">Carregando…</p>
        ) : (
          <ul className="mt-4 divide-y">
            {(team.data ?? []).map((member) => {
              const isSelf = member.user_id !== null && member.user_id === access.data?.userId;
              if (editingId === member.id) {
                return (
                  <li key={member.id} className="py-3">
                    <form onSubmit={saveMember} className="space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="member-name">Nome</Label>
                        <Input
                          id="member-name"
                          required
                          maxLength={40}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="h-11"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="member-role">Cargo</Label>
                        <select
                          id="member-role"
                          value={editRole}
                          onChange={(e) =>
                            setEditRole(e.target.value === "admin" ? "admin" : "funcionario")
                          }
                          className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
                        >
                          <option value="funcionario">Funcionário</option>
                          <option value="admin">Administrador</option>
                        </select>
                      </div>
                      <div className="flex gap-2">
                        <Button type="submit" disabled={busy}>
                          Salvar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={busy}
                          onClick={() => setEditingId(null)}
                        >
                          Cancelar
                        </Button>
                      </div>
                    </form>
                  </li>
                );
              }
              return (
                <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {member.name}
                      {isSelf && <span className="text-muted-foreground"> (você)</span>}
                    </p>
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">
                      {member.role === "admin" ? "Administrador" : "Funcionário"}
                    </p>
                  </div>
                  {!isSelf && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => {
                        setEditingId(member.id);
                        setEditName(member.name);
                        setEditRole(member.role);
                      }}
                    >
                      Editar
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
