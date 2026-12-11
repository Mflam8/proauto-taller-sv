// Calcula el siguiente número de cotización a partir del mayor número existente.
// Los números se guardan como COT-0001, COT-0002, ...
export async function siguienteNumeroCotizacion(base44: any): Promise<string> {
  let cotizaciones: any[] = [];
  let skip = 0;
  const limit = 500;
  let hasMore = true;

  while (hasMore) {
    const batch = await base44.asServiceRole.entities.Cotizacion.list('-created_date', limit, skip);
    if (!batch || !batch.length) break;
    cotizaciones = cotizaciones.concat(batch);
    hasMore = batch.length === limit;
    skip += limit;
  }

  let maxNumber = 0;
  for (const c of cotizaciones) {
    const match = String(c.numero_cotizacion || '').match(/(\d+)/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNumber) maxNumber = num;
    }
  }

  return `COT-${String(maxNumber + 1).padStart(4, '0')}`;
}