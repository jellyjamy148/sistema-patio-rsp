import { cn } from "@/lib/utils";

/** Símbolo minimalista da bandeira do Brasil. */
export function BrazilFlag({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 20"
      role="img"
      aria-label="Bandeira do Brasil"
      className={cn("h-5 w-7 shrink-0", className)}
    >
      <rect width="28" height="20" rx="3" className="fill-flag-green" />
      <path d="M14 3 25 10 14 17 3 10Z" className="fill-flag-yellow" />
      <circle cx="14" cy="10" r="4" className="fill-flag-blue" />
    </svg>
  );
}
