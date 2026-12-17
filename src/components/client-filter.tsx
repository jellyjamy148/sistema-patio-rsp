import { useQuery } from "@tanstack/react-query";

import { ALL_CLIENTS, NO_CLIENT, NO_CLIENT_LABEL, clientsQuery } from "@/lib/parking";

const chip =
  "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground";

/** Botões para filtrar a lista por cliente. */
export function ClientFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const clients = useQuery(clientsQuery);
  const options = [
    { id: ALL_CLIENTS, name: "Todos" },
    ...(clients.data ?? []),
    { id: NO_CLIENT, name: NO_CLIENT_LABEL },
  ];
  return (
    <div role="group" aria-label="Filtrar por cliente" className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={chip}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}

export function ClientBadge({ name }: { name: string }) {
  if (!name) return null;
  return (
    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">{name}</span>
  );
}
