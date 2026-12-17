import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { BrazilFlag } from "@/components/brazil-flag";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { LOT_NAME, useAccess } from "@/lib/parking";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: AuthenticatedLayout,
});

const navClass =
  "-mb-px border-b-2 border-transparent px-1 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:border-primary data-[status=active]:text-primary";

function AuthenticatedLayout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const access = useAccess();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 pt-4">
          <span className="font-display text-2xl font-semibold leading-none text-primary">{LOT_NAME}</span>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut /> Sair
            </Button>
            <BrazilFlag />
          </div>
        </div>
        <nav className="mx-auto flex max-w-3xl gap-6 px-4 pt-2">
          {access.data?.isStaff && (
            <>
              <Link to="/patio" className={navClass}>
                Pátio
              </Link>
              <Link to="/historico" className={navClass}>
                Histórico
              </Link>
              <Link to="/fechamento" className={navClass}>
                Fechamento
              </Link>
              {access.data.isAdmin && (
                <Link to="/ajustes" className={navClass}>
                  Ajustes
                </Link>
              )}
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        {access.isLoading ? (
          <p className="py-16 text-center text-muted-foreground">Carregando…</p>
        ) : access.isError ? (
          <div className="py-16 text-center">
            <p>Não foi possível carregar sua conta.</p>
            <Button className="mt-4" onClick={() => access.refetch()}>
              Tentar de novo
            </Button>
          </div>
        ) : access.data?.isStaff ? (
          <Outlet />
        ) : (
          <div className="mx-auto max-w-md py-16 text-center">
            <h1 className="text-3xl font-semibold">Aguardando liberação</h1>
            <p className="mt-3 text-muted-foreground">
              Esta conta ainda não tem acesso. Peça ao responsável pelo estacionamento para liberar.
            </p>
            <Button className="mt-6" variant="outline" onClick={() => access.refetch()}>
              Já fui liberado
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
