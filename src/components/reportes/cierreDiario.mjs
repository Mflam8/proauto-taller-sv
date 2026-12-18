const dayFormat = new Intl.DateTimeFormat("sv-SE", {timeZone:"America/El_Salvador", year:"numeric", month:"2-digit", day:"2-digit"});
export const localDay = value => dayFormat.format(new Date(value));
export const nextDay = (day, n=1) => {
  const t = new Date(day+"T12:00:00Z"); t.setUTCDate(t.getUTCDate()+n); return t.toISOString().slice(0,10);
};
export const storedDay = value => {
  if (typeof value !== "string") return null;
  if (/^\d{4}-\d\d-\d\d$/.test(value)) return value;
  return Number.isFinite(Date.parse(value)) ? localDay(value) : null;
};
const cents = n => {
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error("Un movimiento tiene un monto inválido.");
  return Math.round(n*100);
};
export const usd = n => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n/100);
export function snapshot(day, invoices, payments, linked, at = new Date()) {
  const fs = invoices.filter(x => storedDay(x.fecha_emision) === day && !["cerrada","anulada","cancelada"].includes(String(x.estado_pago||"").toLowerCase()));
  const ps = payments.filter(x => storedDay(x.fecha_pago) === day);
  const byId = new Map([...linked,...invoices].map(x => [x.id,x]));
  const rows = ps.map(p => ({id:p.id, folio:byId.get(p.factura_id)?.numero_factura || "Sin folio visible", date:storedDay(byId.get(p.factura_id)?.fecha_emision), method:p.metodo_pago || "Sin método", amount:cents(p.monto), remitted:storedDay(p.fecha_remesa)}));
  const invoiceRows = fs.map(f => ({id:f.id,folio:f.numero_factura || "Sin folio visible",amount:cents(f.total)}));
  const methods = new Map();
  for (const r of rows) methods.set(r.method,(methods.get(r.method)||0)+r.amount);
  const billed = invoiceRows.reduce((s,r)=>s+r.amount,0);
  const received = rows.reduce((s,r)=>s+r.amount,0);
  return {day,at:at.toISOString(),billed,received,rows,invoiceRows,methods:[...methods],withoutRemittance:rows.filter(r=>!r.remitted).length,withoutInvoice:rows.filter(r=>r.folio==="Sin folio visible").length};
}
const esc = x => String(x ?? "—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cell = (x,cls="") => '<td class="'+cls+'">'+esc(x)+'</td>';
export function reportHtml(r) {
  const stamp = new Date(r.at).toLocaleString("es-SV",{timeZone:"America/El_Salvador",dateStyle:"medium",timeStyle:"short"});
  return '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cierre diario PROAUTO '+esc(r.day)+'</title><style>body{font:16px system-ui;color:#17202a;background:#fff;margin:32px auto;padding:0 16px;max-width:800px}h1{color:#ad171f}table{width:100%;border-collapse:collapse;margin-bottom:24px}td,th{padding:7px 5px;border-bottom:1px solid #ddd;text-align:left}.n{text-align:right}small{color:#454d56}@media print{body{margin:0;padding:0}}</style><h1>PROAUTO · Cierre diario</h1><p><strong>'+esc(r.day)+'</strong> · El Salvador</p><small>Copia para revisión · Datos consultados el '+esc(stamp)+'</small><p>Facturado: <strong>'+usd(r.billed)+'</strong> ('+r.invoiceRows.length+' facturas) · Cobrado: <strong>'+usd(r.received)+'</strong> ('+r.rows.length+' cobros)</p><p>Sin fecha de remesa: '+r.withoutRemittance+' · Sin factura visible: '+r.withoutInvoice+'</p><h2>Cobros por forma de pago</h2><table>'+r.methods.map(([label,amount])=>'<tr>'+cell(label)+cell(usd(amount),"n")+'</tr>').join("")+'</table><h2>Facturas emitidas</h2><table><tr><th>Folio</th><th class="n">Total</th></tr>'+r.invoiceRows.map(f=>'<tr>'+cell(f.folio)+cell(usd(f.amount),"n")+'</tr>').join("")+'</table><h2>Cobros registrados</h2><table><tr><th>Folio</th><th>Factura emitida</th><th>Forma de pago</th><th>Remesa</th><th class="n">Total</th></tr>'+r.rows.map(p=>'<tr>'+cell(p.folio)+cell(p.date)+cell(p.method)+cell(p.remitted)+cell(usd(p.amount),"n")+'</tr>').join("")+'</table><small>Solo incluye registros sincronizados al momento de la consulta. No es un documento fiscal ni un cierre contable definitivo.</small></html>';
}