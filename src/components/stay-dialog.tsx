import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { calculateCharge } from "@/lib/billing";
import {
  NO_CLIENT,
  NO_CLIENT_LABEL,
  PHOTO_BUCKET,
  clientsQuery,
  formatDateTime,
  formatMoney,
  stayPhotosQuery,
  toLocalInput,
  uploadStayPhotos,
  type Stay,
} from "@/lib/parking";

export function StayDialog({ stay, onClose }: { stay: Stay | null; onClose: () => void }) {
  return (
    <Dialog open={stay !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        {stay && <StayDetails key={stay.id} stay={stay} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function StayDetails({ stay, onClose }: { stay: Stay; onClose: () => void }) {
  const queryClient = useQueryClient();
  const photos = useQuery(stayPhotosQuery(stay.id));
  const clients = useQuery(clientsQuery);
  const [exitAt, setExitAt] = useState(() => toLocalInput(new Date()));
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isOpen = stay.exit_at === null;

  useEffect(() => setConfirmDelete(false), [stay.id]);

  const entry = new Date(stay.entry_at);
  const exit = new Date(exitAt);
  const exitValid = !Number.isNaN(exit.getTime()) && exit.getTime() >= entry.getTime();
  const rate = Number(stay.daily_rate);
  const charge = exitValid ? calculateCharge(entry, exit, rate) : null;

  async function handleCheckout() {
    if (!charge) return;
    setBusy(true);
    const { error } = await supabase
      .from("stays")
      .update({ exit_at: exit.toISOString(), days_charged: charge.days, amount_due: charge.amount })
      .eq("id", stay.id);
    setBusy(false);
    if (error) {
      toast.error("Não foi possível registrar a saída.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["stays"] });
    toast.success(`Saída registrada: ${stay.plate} — ${formatMoney(charge.amount)}`);
    onClose();
  }

  async function handleClientChange(value: string) {
    setBusy(true);
    const { error } = await supabase
      .from("stays")
      .update({ client_id: value === NO_CLIENT ? null : value })
      .eq("id", stay.id);
    setBusy(false);
    if (error) {
      toast.error("Não foi possível mudar o cliente.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["stays"] });
    toast.success("Cliente atualizado.");
  }

  async function handleAddPhotos(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    try {
      await uploadStayPhotos(stay.id, files);
      toast.success("Foto adicionada.");
    } catch {
      toast.error("Não foi possível enviar a foto.");
    } finally {
      setBusy(false);
      await queryClient.invalidateQueries({ queryKey: ["stay-photos", stay.id] });
    }
  }

  async function handleDelete() {
    setBusy(true);
    const paths = (photos.data ?? []).map((p) => p.path);
    if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
    const { error } = await supabase.from("stays").delete().eq("id", stay.id);
    setBusy(false);
    if (error) {
      toast.error("Não foi possível apagar o registro.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["stays"] });
    toast.success("Registro apagado.");
    onClose();
  }

  const details = [
    ["Modelo", stay.vehicle_model],
    ["Cor", stay.color],
    ["Responsável", stay.customer_name],
    ["Telefone", stay.customer_phone],
    ["Entrada", formatDateTime(stay.entry_at)],
    ["Saída", stay.exit_at ? formatDateTime(stay.exit_at) : ""],
    ["Diária", formatMoney(rate)],
  ].filter(([, value]) => value);

  return (
    <div className="space-y-5">
      <DialogHeader>
        <DialogTitle className="flex justify-center sm:justify-start">
          <span className="plate text-4xl">{stay.plate}</span>
        </DialogTitle>
        <DialogDescription>{isOpen ? "Veículo no pátio" : "Estadia encerrada"}</DialogDescription>
      </DialogHeader>

      <div className="space-y-1.5">
        <Label htmlFor="stay-client">Cliente</Label>
        <select
          id="stay-client"
          value={stay.client_id ?? NO_CLIENT}
          disabled={busy}
          onChange={(e) => void handleClientChange(e.target.value)}
          className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
        >
          {(clients.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value={NO_CLIENT}>{NO_CLIENT_LABEL}</option>
        </select>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        {details.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {stay.notes && <p className="rounded-md bg-secondary p-3 text-sm">{stay.notes}</p>}

      <section className="space-y-2">
        <h3 className="text-xl font-semibold">Fotos</h3>
        {photos.isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : photos.data?.length ? (
          <div className="grid grid-cols-3 gap-2">
            {photos.data.map((photo) => (
              <a key={photo.id} href={photo.url} target="_blank" rel="noreferrer">
                <img
                  src={photo.url}
                  alt={`Foto do veículo ${stay.plate}`}
                  className="aspect-square w-full rounded-md border object-cover"
                />
              </a>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhuma foto anexada.</p>
        )}
        <Input
          type="file"
          accept="image/*"
          multiple
          aria-label="Anexar fotos"
          disabled={busy}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            void handleAddPhotos(files);
          }}
        />
      </section>

      {isOpen ? (
        <section className="space-y-3 rounded-lg border-2 border-foreground p-4">
          <h3 className="text-xl font-semibold">Registrar saída</h3>
          <div className="space-y-1.5">
            <Label htmlFor="exit">Data e hora da saída</Label>
            <Input id="exit" type="datetime-local" value={exitAt} onChange={(e) => setExitAt(e.target.value)} />
          </div>
          {charge ? (
            <div className="flex items-end justify-between">
              <p className="text-sm text-muted-foreground">
                {charge.days} {charge.days === 1 ? "diária" : "diárias"} × {formatMoney(rate)}
              </p>
              <p className="font-display text-4xl font-bold leading-none" data-testid="amount-due">
                {formatMoney(charge.amount)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-destructive">A saída precisa ser depois da entrada.</p>
          )}
          <Button
            variant="signal"
            className="h-12 w-full text-base"
            disabled={busy || !charge}
            onClick={handleCheckout}
          >
            Confirmar saída
          </Button>
        </section>
      ) : (
        <section className="flex items-end justify-between rounded-lg border-2 border-foreground p-4">
          <p className="text-sm text-muted-foreground">
            {stay.days_charged} {stay.days_charged === 1 ? "diária" : "diárias"} × {formatMoney(rate)}
          </p>
          <p className="font-display text-4xl font-bold leading-none">
            {formatMoney(Number(stay.amount_due ?? 0))}
          </p>
        </section>
      )}

      {confirmDelete ? (
        <div className="flex gap-2">
          <Button variant="destructive" className="flex-1" disabled={busy} onClick={handleDelete}>
            Apagar de vez
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => setConfirmDelete(false)}>
            Cancelar
          </Button>
        </div>
      ) : (
        <Button variant="ghost" className="w-full text-destructive" onClick={() => setConfirmDelete(true)}>
          Apagar registro
        </Button>
      )}
    </div>
  );
}
