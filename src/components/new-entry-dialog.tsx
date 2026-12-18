import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  NO_CLIENT,
  NO_CLIENT_LABEL,
  clientsQuery,
  dailyRateQuery,
  formatMoney,
  normalizePlate,
  toLocalInput,
  uploadStayPhotos,
} from "@/lib/parking";

export function NewEntryDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient();
  const rate = useQuery(dailyRateQuery);
  const clients = useQuery(clientsQuery);
  const [clientId, setClientId] = useState("");
  const [plate, setPlate] = useState("");
  const [model, setModel] = useState("");
  const [color, setColor] = useState("");
  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [entryAt, setEntryAt] = useState(() => toLocalInput(new Date()));
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  function reset() {
    setClientId("");
    setPlate("");
    setModel("");
    setColor("");
    setCustomer("");
    setPhone("");
    setNotes("");
    setFiles([]);
    setEntryAt(toLocalInput(new Date()));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (plate.length < 5) {
      toast.error("Informe a placa completa.");
      return;
    }
    if (!clientId) {
      toast.error("Selecione o cliente.");
      return;
    }
    const entry = new Date(entryAt);
    if (Number.isNaN(entry.getTime())) {
      toast.error("Informe a data de entrada.");
      return;
    }
    if (rate.data === undefined) {
      toast.error("Não foi possível ler o valor da diária. Tente de novo.");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from("stays")
        .insert({
          plate,
          vehicle_model: model.trim(),
          color: color.trim(),
          client_id: clientId === NO_CLIENT ? null : clientId,
          customer_name: customer.trim(),
          customer_phone: phone.trim(),
          notes: notes.trim(),
          entry_at: entry.toISOString(),
          daily_rate: rate.data,
        })
        .select("id")
        .single();
      if (error) throw error;
      let photoFailed = false;
      if (files.length) {
        try {
          await uploadStayPhotos(data.id, files);
        } catch {
          photoFailed = true;
        }
      }
      await queryClient.invalidateQueries({ queryKey: ["stays"] });
      if (photoFailed) toast.warning("Entrada registrada, mas alguma foto não foi enviada.");
      else toast.success(`Entrada registrada: ${plate}`);
      reset();
      onOpenChange(false);
    } catch (err) {
      // 23505: o banco recusa uma segunda entrada em aberto para a mesma placa.
      const duplicate = typeof err === "object" && err !== null && "code" in err && err.code === "23505";
      if (duplicate) await queryClient.invalidateQueries({ queryKey: ["stays"] });
      toast.error(
        duplicate
          ? `A placa ${plate} já está no pátio. Registre a saída antes de uma nova entrada.`
          : "Não foi possível registrar a entrada.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-semibold">Registrar entrada</DialogTitle>
          <DialogDescription>
            Diária atual: {rate.data !== undefined ? formatMoney(rate.data) : "…"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="plate">Placa</Label>
            <Input
              id="plate"
              required
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="ABC1D23"
              value={plate}
              onChange={(e) => setPlate(normalizePlate(e.target.value))}
              className="h-14 font-display text-3xl font-bold tracking-[0.15em]"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="client">Cliente</Label>
            <select
              id="client"
              required
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
            >
              <option value="" disabled>
                Selecione…
              </option>
              {(clients.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value={NO_CLIENT}>{NO_CLIENT_LABEL}</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="model">Modelo</Label>
              <Input id="model" value={model} onChange={(e) => setModel(e.target.value)} maxLength={60} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="color">Cor</Label>
              <Input id="color" value={color} onChange={(e) => setColor(e.target.value)} maxLength={30} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="customer">Responsável</Label>
              <Input id="customer" value={customer} onChange={(e) => setCustomer(e.target.value)} maxLength={80} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Telefone</Label>
              <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="entry">Entrada</Label>
            <Input
              id="entry"
              type="datetime-local"
              required
              value={entryAt}
              onChange={(e) => setEntryAt(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="photos">Fotos do veículo</Label>
            <Input
              id="photos"
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
            {files.length > 0 && (
              <p className="text-sm text-muted-foreground">{files.length} foto(s) selecionada(s)</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Observações</Label>
            <Textarea
              id="notes"
              rows={2}
              placeholder="Riscos, objetos deixados, vaga…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
            />
          </div>
          <Button type="submit" variant="signal" disabled={busy} className="h-12 w-full text-base">
            {busy ? "Salvando…" : "Registrar entrada"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
