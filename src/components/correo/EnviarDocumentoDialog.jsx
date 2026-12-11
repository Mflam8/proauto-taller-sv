import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Loader2, Send } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { estaEnLinea, encolar, esErrorDeRed } from "@/lib/offline";

/**
 * EnviarDocumentoDialog — envía una cotización o una factura por correo.
 * Si no hay internet, la deja en cola y avisa que se enviará al reconectar.
 * Solo confirma "enviado" cuando el servidor acepta el correo.
 */
export default function EnviarDocumentoDialog({
  open,
  onClose,
  tipo,
  numero,
  funcion,
  cliente,
  construirPayload,
  onCorreoGuardado,
}) {
  const { toast } = useToast();
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (open) {
      setCorreo(cliente?.email || "");
      setError("");
    }
  }, [open, cliente?.email]);

  const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo.trim());

  const guardarCorreo = async (destino) => {
    if (!onCorreoGuardado) return;
    if (!cliente || destino === (cliente.email || "")) return;
    try {
      await onCorreoGuardado(destino);
    } catch {
      // si no se puede guardar, el correo igual se envía
    }
  };

  const dejarEnCola = (destino) => {
    encolar({
      tipo: "correo",
      funcion,
      payload: construirPayload(destino),
      descripcion: `${tipo} ${numero} para ${destino}`,
    });
    toast({
      title: "En cola para enviar",
      description: `Se enviará a ${destino} cuando vuelva el internet.`,
    });
    onClose();
  };

  const enviar = async () => {
    const destino = correo.trim();
    if (!correoValido) {
      setError("Escribe un correo electrónico válido.");
      return;
    }
    setError("");
    if (!estaEnLinea()) {
      dejarEnCola(destino);
      return;
    }
    setEnviando(true);
    try {
      const res = await base44.functions.invoke(funcion, construirPayload(destino));
      if (res.data?.error) throw new Error(res.data.error);
      await guardarCorreo(destino);
      toast({
        title: "Correo enviado",
        description: `${tipo} ${numero} se envió a ${destino}.`,
      });
      onClose();
    } catch (err) {
      if (esErrorDeRed(err)) {
        dejarEnCola(destino);
      } else {
        setError(err.message || "No se pudo enviar el correo.");
      }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Mail className="w-5 h-5 text-[#E31E24]" />
            Enviar {tipo.toLowerCase()} por correo
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <p className="text-sm font-semibold text-gray-900">
              {tipo} {numero}
            </p>
            {cliente?.nombre_completo && (
              <p className="text-sm text-gray-600">{cliente.nombre_completo}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="correo-documento" className="text-sm font-semibold text-gray-700">
              Correo del cliente
            </Label>
            <Input
              id="correo-documento"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="cliente@correo.com"
              className="h-11 border-gray-300 focus:border-[#E31E24]"
            />
            <p className="text-xs text-gray-500">
              Se adjunta el {tipo.toLowerCase()} en PDF. Si el cliente no tiene correo, escríbelo aquí.
            </p>
            {!estaEnLinea() && (
              <p className="text-xs font-medium text-amber-700">
                Sin conexión: quedará en cola y saldrá al volver el internet.
              </p>
            )}
            {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onClose} disabled={enviando}>
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={enviar}
              disabled={enviando || !correo.trim()}
              className="bg-gradient-to-r from-[#E31E24] to-[#B71C1C] text-white gap-2"
            >
              {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {enviando ? "Enviando…" : "Enviar por correo"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}