import { queryOptions, useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { DEFAULT_DAILY_RATE, LOT_TIMEZONE, monthRange } from "@/lib/billing";

export const LOT_NAME = "Pátio RSP";
export const PHOTO_BUCKET = "vehicle-photos";

export type Stay = Tables<"stays">;
export type StayPhoto = Tables<"stay_photos">;
export type Client = Tables<"clients">;

/** Filtro de cliente nas listas: todos, sem cliente (avulso) ou o id de um cliente. */
export const ALL_CLIENTS = "all";
export const NO_CLIENT = "none";
export const NO_CLIENT_LABEL = "Avulso";

export const matchesClient = (stay: Pick<Stay, "client_id">, filter: string) =>
  filter === ALL_CLIENTS || (filter === NO_CLIENT ? stay.client_id === null : stay.client_id === filter);

export const clientName = (clients: Client[] | undefined, id: string | null) =>
  id === null ? "" : (clients?.find((c) => c.id === id)?.name ?? "");

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatMoney = (value: number) => money.format(value);

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    timeZone: LOT_TIMEZONE,
    dateStyle: "short",
    timeStyle: "short",
  });

/** Valor para <input type="datetime-local"> no horário do aparelho. */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const normalizePlate = (value: string) =>
  value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);

export const accessQuery = queryOptions({
  queryKey: ["access"],
  queryFn: async () => {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) return { userId: null, email: "", isStaff: false, isAdmin: false };
    const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    if (error) throw error;
    const roles = (data ?? []).map((r) => r.role);
    return {
      userId: user.id,
      email: user.email ?? "",
      isStaff: roles.length > 0,
      isAdmin: roles.includes("admin"),
    };
  },
});
export const useAccess = () => useQuery(accessQuery);

export const loginUsersQuery = queryOptions({
  queryKey: ["login-users"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("list_login_names");
    if (error) throw error;
    return data;
  },
});

export const dailyRateQuery = queryOptions({
  queryKey: ["daily-rate"],
  queryFn: async () => {
    const { data, error } = await supabase.from("settings").select("daily_rate").maybeSingle();
    if (error) throw error;
    return data ? Number(data.daily_rate) : DEFAULT_DAILY_RATE;
  },
});

export const clientsQuery = queryOptions({
  queryKey: ["clients"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .order("sort")
      .order("name")
      .limit(200);
    if (error) throw error;
    return data;
  },
});

/** Estadias encerradas de um cliente com saída dentro do mês (todas as páginas). */
export const closingQuery = (clientFilter: string, year: number, month: number) =>
  queryOptions({
    queryKey: ["stays", "closing", clientFilter, year, month],
    queryFn: async () => {
      const { start, end } = monthRange(year, month);
      const all: Stay[] = [];
      for (;;) {
        let query = supabase
          .from("stays")
          .select("*")
          .gte("exit_at", start.toISOString())
          .lt("exit_at", end.toISOString());
        query =
          clientFilter === NO_CLIENT ? query.is("client_id", null) : query.eq("client_id", clientFilter);
        const { data, error } = await query
          .order("exit_at")
          .order("id")
          .range(all.length, all.length + 499);
        if (error) throw error;
        all.push(...data);
        if (data.length === 0 || data.length < 500) return all;
      }
    },
  });

export const openStaysQuery = queryOptions({
  queryKey: ["stays", "open"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("stays")
      .select("*")
      .is("exit_at", null)
      .order("entry_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return data;
  },
});

export const closedStaysQuery = queryOptions({
  queryKey: ["stays", "closed"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("stays")
      .select("*")
      .not("exit_at", "is", null)
      .order("exit_at", { ascending: false })
      .limit(300);
    if (error) throw error;
    return data;
  },
});

export const stayPhotosQuery = (stayId: string) =>
  queryOptions({
    queryKey: ["stay-photos", stayId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stay_photos")
        .select("id, path")
        .eq("stay_id", stayId)
        .order("created_at")
        .limit(50);
      if (error) throw error;
      if (!data.length) return [];
      const { data: signed, error: signError } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrls(
          data.map((p) => p.path),
          3600,
        );
      if (signError) throw signError;
      return data.map((p, i) => ({ ...p, url: signed[i]?.signedUrl ?? "" }));
    },
  });

export async function uploadStayPhotos(stayId: string, files: File[]) {
  for (const file of files) {
    const ext = file.name.includes(".") ? file.name.split(".").pop() : "jpg";
    const path = `${stayId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(path, file, { contentType: file.type });
    if (error) throw error;
    const { error: rowError } = await supabase.from("stay_photos").insert({ stay_id: stayId, path });
    if (rowError) throw rowError;
  }
}
