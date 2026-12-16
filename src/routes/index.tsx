import { createFileRoute, Link } from "@tanstack/react-router";

import { BrazilFlag } from "@/components/brazil-flag";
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
    <main className="flex min-h-screen flex-col bg-background">
      <header className="flex justify-end px-6 pt-5">
        <BrazilFlag />
      </header>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 py-16">
        <h1 className="text-6xl font-bold leading-none text-primary sm:text-7xl">Pátio RSP</h1>
        <p className="mt-4 max-w-md text-lg text-muted-foreground">
          Registro de entrada e saída de carros e cálculo de diária
        </p>
        <div className="mt-10">
          <Button asChild variant="signal" size="lg" className="h-12 px-10 text-base">
            <Link to="/patio">Entrar no sistema</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
