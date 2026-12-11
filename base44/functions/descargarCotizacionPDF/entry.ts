import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { jsPDF } from 'npm:jspdf@4.2.1';
import { construirCotizacionPdf, numeroVisible } from '../../shared/cotizacionPdf.ts';

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'jefe_taller'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { cotizacion_id } = body;
    if (!cotizacion_id) return Response.json({ error: 'Falta la cotización' }, { status: 400 });

    const cotizacion = await base44.asServiceRole.entities.Cotizacion.get(cotizacion_id);
    if (!cotizacion) return Response.json({ error: 'Cotización no encontrada' }, { status: 404 });

    const cliente = cotizacion.cliente_id
      ? await base44.asServiceRole.entities.Cliente.get(cotizacion.cliente_id).catch(() => null)
      : null;
    const vehiculo = cotizacion.vehiculo_id
      ? await base44.asServiceRole.entities.Vehiculo.get(cotizacion.vehiculo_id).catch(() => null)
      : null;

    const pdfBase64 = await construirCotizacionPdf(jsPDF, {
      cotizacion: { ...cotizacion, fecha: cotizacion.created_date },
      cliente,
      vehiculo,
    });

    const numero = numeroVisible(cotizacion);
    return Response.json({
      success: true,
      filename: `Cotizacion_${numero}.pdf`,
      pdf_base64: pdfBase64,
    });
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}