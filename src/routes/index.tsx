import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pátio RSP — Controle de estacionamento" },
      {
        name: "description",
        content:
          "Sistema do estacionamento Pátio RSP: registro de placas, fotos dos veículos e cálculo automático das diárias.",
      },
      { property: "og:title", content: "Pátio RSP — Controle de estacionamento" },
      {
        property: "og:description",
        content:
          "Registro de placas, fotos dos veículos e cálculo automático das diárias do Pátio RSP.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen flex-col bg-primary text-primary-foreground">
      <div className="hazard h-3 w-full" />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 py-16">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-signal">
          Estacionamento
        </p>
        <h1 className="mt-3 text-7xl font-bold uppercase leading-none sm:text-8xl">Pátio RSP</h1>
        <p className="mt-6 max-w-md text-lg text-primary-foreground/75">
          Entrada e saída de veículos por placa, fotos anexadas e diárias calculadas na hora.
        </p>
        <div className="mt-10">
          <Button asChild variant="signal" size="lg" className="h-12 px-10 text-base">
            <Link to="/patio">Entrar no sistema</Link>
          </Button>
        </div>
      </div>
      <div className="hazard h-3 w-full" />
    </main>
  );
}
