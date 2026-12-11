import React, { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { WifiOff, RefreshCw, CloudUpload, AlertTriangle, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useConexion, useCola } from "@/hooks/useOffline";
import { sincronizarCola, descartarOperacion } from "@/lib/offline";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

/**
 * EstadoConexion — indica si hay internet y cuántos registros esperan sincronizarse.
 * Al tocarlo muestra lo que está pendiente y permite descartar lo que ya no aplica.
 */
export default function EstadoConexion({ compacto = false }) {
  const enLinea = useConexion();
  const cola = useCola();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [sincronizando, setSincronizando] = useState(false);
  const [detalleAbierto, setDetalleAbierto] = useState(false);

  const pendientes = cola.length;
  const conError = cola.filter((op) => op.error).length;

  // Confirmación cuando la sincronización automática termina de subir algo.
  useEffect(() => {
    const alTerminar = (evento) => {
      const resultado = evento.detail || {};
      if (resultado.procesados > 0) {
        toast({
          title: `${resultado.procesados} pendiente${resultado.procesados === 1 ? "" : "s"} sincronizado${resultado.procesados === 1 ? "" : "s"}`,
          description: "Ya quedó guardado en el sistema.",
        });
      }
    };
    window.addEventListener("proauto-sync-resultado", alTerminar);
    return () => window.removeEventListener("proauto-sync-resultado", alTerminar);
  }, [toast]);

  const sincronizar = async () => {
    if (sincronizando) return;
    setSincronizando(true);
    try {
      const resultado = await sincronizarCola();
      if (resultado.procesados > 0) {
        queryClient.invalidateQueries();
        toast({
          title: `${resultado.procesados} pendiente${resultado.procesados === 1 ? "" : "s"} sincronizado${resultado.procesados === 1 ? "" : "s"}`,
          description: "Ya quedó guardado en el sistema.",
        });
      }
    } finally {
      setSincronizando(false);
    }
  };

  if (enLinea && pendientes === 0) return null;

  const texto = !enLinea
    ? `Sin conexión${pendientes > 0 ? ` · ${pendientes} por enviar` : ""}`
    : sincronizando
      ? "Sincronizando…"
      : conError > 0
        ? `${pendientes} pendiente${pendientes === 1 ? "" : "s"} · revisar`
        : `${pendientes} por sincronizar`;

  return (
    <>
      <button
        type="button"
        onClick={() => setDetalleAbierto(true)}
        className={cn(
          "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
          compacto && "px-2 py-0.5",
          !enLinea
            ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
            : conError > 0
              ? "bg-red-100 text-red-900 hover:bg-red-200"
              : "bg-blue-100 text-blue-900 hover:bg-blue-200"
        )}
        title={conError > 0 ? cola.find((op) => op.error)?.error : "Ver pendientes"}
      >
        {!enLinea ? (
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
        ) : sincronizando ? (
          <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
        ) : conError > 0 ? (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <CloudUpload className="h-3.5 w-3.5 shrink-0" />
        )}
        <span className="truncate">{texto}</span>
      </button>

      <Dialog open={detalleAbierto} onOpenChange={setDetalleAbierto}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              {enLinea ? (
                <CloudUpload className="h-5 w-5 text-blue-600" />
              ) : (
                <WifiOff className="h-5 w-5 text-amber-600" />
              )}
              Pendientes de sincronizar
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            {!enLinea && (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                Sin conexión. Lo que registres se guarda en este teléfono y sube solo al volver el internet.
              </p>
            )}

            <div className="max-h-64 space-y-2 overflow-y-auto">
              {cola.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-500">No hay nada pendiente.</p>
              ) : (
                cola.map((op) => (
                  <div key={op.id} className="rounded-lg border border-gray-200 p-3">
                    <p className="text-sm font-semibold text-gray-900">
                      {op.descripcion || op.tipo}
                    </p>
                    <p className="text-xs text-gray-500">
                      {new Date(op.creado).toLocaleString("es-SV")}
                    </p>
                    {op.error && (
                      <p className="mt-1 text-xs font-medium text-red-600">{op.error}</p>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => descartarOperacion(op.id)}
                      className="mt-1 h-8 px-2 text-xs text-gray-500 hover:text-red-600"
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" />
                      Descartar
                    </Button>
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setDetalleAbierto(false)}>
                Cerrar
              </Button>
              <Button
                type="button"
                onClick={sincronizar}
                disabled={sincronizando || !enLinea || cola.length === 0}
                className="gap-2 bg-[#E31E24] text-white hover:bg-[#B71C1C]"
              >
                {sincronizando ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Sincronizar ahora
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}