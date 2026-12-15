import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — Pátio RSP" },
      { name: "description", content: "Crie uma nova senha para acessar o sistema do Pátio RSP." },
      { property: "og:title", content: "Nova senha — Pátio RSP" },
      {
        property: "og:description",
        content: "Crie uma nova senha para acessar o sistema do Pátio RSP.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("Não foi possível salvar. Abra novamente o link do e-mail.");
      return;
    }
    toast.success("Senha atualizada.");
    navigate({ to: "/patio", replace: true });
  }

  return (
    <main className="flex min-h-screen flex-col bg-background">
      <div className="hazard h-3 w-full" />
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-10">
        <h1 className="text-5xl font-bold uppercase">Nova senha</h1>
        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="password">Nova senha</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11"
            />
          </div>
          <Button type="submit" disabled={busy} className="h-11 w-full text-base">
            Salvar senha
          </Button>
        </form>
      </div>
    </main>
  );
}
