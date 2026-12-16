import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BrazilFlag } from "@/components/brazil-flag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { loginWithPin } from "@/lib/login.functions";
import { LOT_NAME, loginUsersQuery } from "@/lib/parking";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Pátio RSP" },
      { name: "description", content: "Acesso da equipe ao sistema do estacionamento Pátio RSP." },
      { property: "og:title", content: "Entrar — Pátio RSP" },
      {
        property: "og:description",
        content: "Acesso da equipe ao sistema do estacionamento Pátio RSP.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const login = useServerFn(loginWithPin);
  const users = useQuery(loginUsersQuery);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);

  const selected = users.data?.find((u) => u.id === selectedId) ?? null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/patio", replace: true });
    });
  }, [navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      const result = await login({ data: { loginId: selected.id, pin } });
      if (result.status === "ok") {
        const { error } = await supabase.auth.setSession({
          access_token: result.accessToken,
          refresh_token: result.refreshToken,
        });
        if (error) throw error;
        navigate({ to: "/patio", replace: true });
        return;
      }
      setPin("");
      toast.error(
        result.status === "wrong"
          ? "Senha incorreta."
          : result.status === "locked"
            ? "Muitas tentativas erradas. Aguarde 15 minutos e tente de novo."
            : "Não foi possível entrar. Tente de novo.",
      );
    } catch {
      toast.error("Não foi possível entrar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-background">
      <header className="flex justify-end px-6 pt-5">
        <BrazilFlag />
      </header>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-10">
        <h1 className="text-5xl font-bold leading-none text-primary sm:text-6xl">
          <Link to="/">{LOT_NAME}</Link>
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Registro de entrada e saída de carros e cálculo de diária
        </p>

        {selected ? (
          <>
            <h2 className="mt-10 text-2xl font-semibold">{selected.name}</h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="pin">Senha</Label>
                <Input
                  id="pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="h-14 text-center text-2xl tracking-[0.5em]"
                />
              </div>
              <Button type="submit" disabled={busy || !pin} className="h-11 w-full text-base">
                Entrar
              </Button>
            </form>
            <button
              type="button"
              className="mt-6 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              onClick={() => {
                setSelectedId(null);
                setPin("");
              }}
            >
              <ArrowLeft className="size-4" /> Trocar de usuário
            </button>
          </>
        ) : (
          <>
            <h2 className="mt-10 text-lg font-medium">Selecione um usuário:</h2>
            {users.isLoading ? (
              <p className="mt-8 text-muted-foreground">Carregando…</p>
            ) : users.isError ? (
              <div className="mt-8">
                <p>Não foi possível carregar os usuários.</p>
                <Button className="mt-4" onClick={() => users.refetch()}>
                  Tentar de novo
                </Button>
              </div>
            ) : users.data?.length ? (
              <ul className="mt-4 space-y-3">
                {users.data.map((u) => (
                  <li key={u.id}>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-13 w-full justify-start bg-card px-5 text-lg font-medium"
                      onClick={() => setSelectedId(u.id)}
                    >
                      {u.name}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-8 text-muted-foreground">Nenhum usuário cadastrado ainda.</p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
