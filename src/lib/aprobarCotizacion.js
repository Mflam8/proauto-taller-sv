import { base44 } from "@/api/base44Client";

export async function aprobarCotizacionConExpediente(cotizacion, metodo) {
  const existentes = await base44.entities.Expediente.filter({ cotizacion_id: cotizacion.id });
  const fechaAprobacion = new Date().toISOString();
  let expediente = existentes[0];

  if (!expediente) {
    const token = String(cotizacion.numero_cotizacion || cotizacion.id.slice(-8))
      .replace(/[^a-z0-9]/gi, "")
      .toUpperCase();
    const servicios = (cotizacion.servicios || []).map((servicio) => servicio.nombre).filter(Boolean);
    expediente = await base44.entities.Expediente.create({
      numero_expediente: `EXP-${new Date().getFullYear()}-${token}`,
      cotizacion_id: cotizacion.id,
      cliente_id: cotizacion.cliente_id,
      ...(cotizacion.vehiculo_id ? { vehiculo_id: cotizacion.vehiculo_id } : {}),
      motivo_visita: `Servicios de cotización ${cotizacion.numero_cotizacion || ""}: ${servicios.join(", ") || "Servicios aprobados"}`,
      indicaciones_cliente: `Servicios aprobados en cotización ${cotizacion.numero_cotizacion || ""}`,
      observaciones: `Abierto al aprobar la cotización ${cotizacion.numero_cotizacion || ""}. Total cotizado: $${Number(cotizacion.total || 0).toFixed(2)}.`,
      estado_interno: "Aprobado",
      estado_cliente: "En revisión",
    });
  }

  await base44.entities.Cotizacion.update(cotizacion.id, {
    estado: "Aprobada",
    fecha_aprobacion: fechaAprobacion,
    metodo_aprobacion: metodo,
  });

  return expediente;
}