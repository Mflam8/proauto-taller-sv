import { base44 } from "@/api/base44Client";

export async function revisarEdicionCotizacion(cotizacionId) {
  const cotizacion = await base44.entities.Cotizacion.get(cotizacionId);
  if (cotizacion.estado !== "Pendiente" || cotizacion.vigente === false) {
    return { editable: false, cotizacion, tieneFactura: false };
  }

  const expedientes = await base44.entities.Expediente.filter({ cotizacion_id: cotizacionId });
  if (!expedientes.length) return { editable: true, cotizacion, tieneFactura: false };

  const facturas = await base44.entities.Factura.filter({
    expediente_id: { $in: expedientes.map((expediente) => expediente.id) },
  });
  const tieneFactura = facturas.length > 0;
  return { editable: !tieneFactura, cotizacion, tieneFactura };
}