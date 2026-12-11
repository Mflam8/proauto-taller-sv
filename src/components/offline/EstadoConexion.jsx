import React, { useState } from "react";
import { WifiOff, RefreshCw, CloudUpload } from "lucide-react";
import { useConexion, useCola } from "@/hooks/useOffline";
import { sincronizarCola } from "@/lib/offline";
import { cn } from "@/lib/utils";

/**
 * EstadoConexion — indica si hay internet y cuántos registros esperan sincronizarse.
 */
export default function EstadoConexion({ compacto = false }) {
  const enLinea = useConexion();
  const cola = useCola();
  const [sincronizando, setSincronizando] = useState(false);

  const pendientes = cola.length;

  const sincronizar = async () => {
    if (sincronizando) return;
    setSincronizando(true);
    try {
      await sincronizarCola();
    } finally {
      setSincronizando(false);
    }
  };

  if (enLinea && pendientes === 0) return null;

  if (!enLinea) {
    return (
      <div
        className={cn(
          "flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900",
          compacto && "px-2 py-0.5"
        )}
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">
          Sin conexión
          {pendientes > 0 ? ` · ${pendientes} por enviar` : ""}
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={sincronizar}
      disabled={sincronizando}
      className={cn(
        "flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-1 text-[11px] font-semibold text-blue-900 transition-colors hover:bg-blue-200 disabled:opacity-70",
        compacto && "px-2 py-0.5"
      )}
      title="Sincronizar ahora"
    >
      {sincronizando ? (
        <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
      ) : (
        <CloudUpload className="h-3.5 w-3.5 shrink-0" />
      )}
      <span className="truncate">
        {sincronizando ? "Sincronizando…" : `${pendientes} por sincronizar`}
      </span>
    </button>
  );
}