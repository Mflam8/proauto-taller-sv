import { base44 } from "@/api/base44Client";

// Descarga en el teléfono o la computadora el PDF de una cotización ya guardada.
export async function descargarCotizacionPDF(cotizacion) {
  const res = await base44.functions.invoke("descargarCotizacionPDF", {
    cotizacion_id: cotizacion.id,
  });
  const data = res.data || {};
  if (data.error) throw new Error(data.error);
  if (!data.pdf_base64) throw new Error("No se pudo generar el PDF.");

  const binario = atob(data.pdf_base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);

  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = data.filename || `Cotizacion-${cotizacion.numero_cotizacion || "PDF"}.pdf`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}