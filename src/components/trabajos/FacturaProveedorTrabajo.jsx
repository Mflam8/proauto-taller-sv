import React, { useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Loader2, Paperclip } from "lucide-react";

export default function FacturaProveedorTrabajo({ trabajo, onUpdated }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [signedUrl, setSignedUrl] = useState("");

  const upload = async (event) => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file) return;
    setBusy(true); setError(""); setSignedUrl("");
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      await base44.entities.TrabajoExpediente.update(trabajo.id, { factura_proveedor_uri: file_uri, factura_proveedor_nombre: file.name });
      await onUpdated?.();
    } catch (e) { setError(e.message || "No se pudo adjuntar la factura."); }
    finally { setBusy(false); }
  };

  const prepararEnlace = async () => {
    setBusy(true); setError("");
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: trabajo.factura_proveedor_uri });
      setSignedUrl(signed_url);
    } catch (e) { setError(e.message || "No se pudo abrir la factura."); }
    finally { setBusy(false); }
  };

  return (
    <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3">
      <p className="mb-2 text-xs font-semibold text-blue-900">Factura del proveedor</p>
      {trabajo.factura_proveedor_uri ? <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 break-all text-xs text-blue-900">{trabajo.factura_proveedor_nombre || "Factura adjunta"}</span>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={prepararEnlace}>Ver factura</Button>
        {signedUrl && <a className="text-xs font-semibold text-blue-700 underline" href={signedUrl} target="_blank" rel="noopener noreferrer">Abrir archivo</a>}
      </div> : <p className="mb-2 text-xs text-gray-600">Aún no hay factura adjunta.</p>}
      <input ref={inputRef} type="file" accept="application/pdf,image/*" className="hidden" onChange={upload} />
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
        {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Paperclip className="mr-1 h-4 w-4" />}
        {busy ? "Procesando…" : trabajo.factura_proveedor_uri ? "Reemplazar factura" : "Adjuntar factura"}
      </Button>
      {error && <p className="mt-2 text-xs text-red-700" role="alert">{error}</p>}
    </div>
  );
}