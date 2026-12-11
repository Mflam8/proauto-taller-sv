import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { jsPDF } from 'npm:jspdf@4.2.1';
import { normalizarCorreo } from '../../shared/destinatario.ts';
import { abToBase64, fmtDate, fmtMoney, texto, cargarLogoDataUrl } from '../../shared/pdfComun.ts';

const RED = "#e10e1d";
const DARK = "#1A1A1A";
const GRAY_DARK = "#424242";
const GRAY_MED = "#757575";
const GRAY_LIGHT = "#E8E8E8";

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'jefe_taller'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { to, cotizacion, cliente, vehiculo } = body;
    if (!to || !cotizacion) return Response.json({ error: 'Faltan campos requeridos' }, { status: 400 });

    const destinatario = normalizarCorreo(to);
    if (!destinatario) return Response.json({ error: 'Correo de destinatario inválido' }, { status: 400 });

    const numeroBase = String(cotizacion.numero_cotizacion || cotizacion.id?.slice(0, 8) || "N/A");
    const numero = numeroBase.toUpperCase().startsWith("COT-") ? numeroBase : `COT-${numeroBase}`;

    const logoDataUrl = await cargarLogoDataUrl();

    const doc = new jsPDF({ unit: 'mm', format: 'letter' });
    const pageW = 216;
    const margin = 15;
    const contentW = pageW - margin * 2;

    // ---- Encabezado ----
    doc.setFillColor(225, 14, 29);
    doc.rect(0, 0, pageW, 38, 'F');

    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, 'JPEG', margin, 6, 30, 26);
      } catch {
        // sin logo
      }
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("PROAUTO", margin + 36, 16);
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text("Taller SV", margin + 36, 22);
    doc.setFontSize(8);
    doc.text("Mecanica General  -  Diagnostico Computarizado", margin + 36, 28);
    doc.text("8 Av Sur Entre 27 y 29 Calle Pte, Santa Ana", margin + 36, 32);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.text("COTIZACION", pageW - margin, 18, { align: "right" });
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`N° ${texto(numero)}`, pageW - margin, 26, { align: "right" });
    doc.text(`Fecha: ${fmtDate(cotizacion.fecha)}`, pageW - margin, 32, { align: "right" });

    // ---- Cliente y vehículo ----
    let y = 48;
    doc.setTextColor(GRAY_MED);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("COTIZADO A", margin, y);
    if (vehiculo) doc.text("VEHICULO", pageW / 2 + 5, y);

    y += 5;
    doc.setTextColor(DARK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(texto(cliente?.nombre_completo || "N/A"), margin, y);
    if (vehiculo) {
      doc.text(`${texto(vehiculo.marca || "")} ${texto(vehiculo.modelo || "")}`.trim(), pageW / 2 + 5, y);
    }

    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(GRAY_DARK);
    if (cliente?.telefono) doc.text(`Tel: ${texto(cliente.telefono)}`, margin, y);
    if (vehiculo) {
      doc.text(`Placa: ${texto(vehiculo.placa || "—")}`, pageW / 2 + 5, y);
      if (vehiculo.anio) doc.text(`Ano: ${vehiculo.anio}`, pageW / 2 + 5, y + 4);
    }

    // ---- Vigencia ----
    y = Math.max(y + 10, 72);
    doc.setDrawColor(GRAY_LIGHT);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageW - margin, y);
    y += 5;

    doc.setFontSize(9);
    doc.setTextColor(GRAY_MED);
    doc.setFont("helvetica", "bold");
    doc.text("VIGENCIA:", margin, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(DARK);
    doc.text(`${cotizacion.vigencia_dias || 15} dias`, margin + 22, y);

    // ---- Servicios ----
    y += 6;
    const colCant = 18;
    const colDesc = contentW - colCant - 30;
    const colPrecio = 30;

    doc.setFillColor(225, 14, 29);
    doc.rect(margin, y, contentW, 7, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("CANT.", margin + 2, y + 5);
    doc.text("DESCRIPCION", margin + colCant + 2, y + 5);
    doc.text("P. UNIT.", margin + contentW - 2, y + 5, { align: "right" });

    y += 7;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);

    const servicios = cotizacion.servicios || [];
    servicios.forEach((servicio, i) => {
      if (i % 2 === 1) {
        doc.setFillColor(245, 245, 245);
        doc.rect(margin, y, contentW, 7, 'F');
      }
      doc.setTextColor(DARK);
      doc.text("1", margin + 2, y + 5);
      const descripcion = texto(servicio.nombre || servicio.descripcion || "");
      const lineas = doc.splitTextToSize(descripcion, colDesc - 4);
      doc.text(lineas[0] || "", margin + colCant + 2, y + 5);
      doc.text(fmtMoney(servicio.precio), margin + contentW - 2, y + 5, { align: "right" });
      y += 7;
      if (y > 240) {
        doc.addPage();
        y = 20;
      }
    });

    doc.setDrawColor(GRAY_LIGHT);
    doc.rect(margin, y - servicios.length * 7, contentW, servicios.length * 7 + 7);

    // ---- Totales ----
    y += 5;
    const totalsX = pageW - margin - 75;
    const totalsW = 75;
    const valueX = totalsX + totalsW - 2;

    doc.setFontSize(9);
    doc.setTextColor(GRAY_DARK);
    doc.setFont("helvetica", "normal");
    doc.text("Subtotal:", totalsX, y);
    doc.text(`$${fmtMoney(cotizacion.subtotal)}`, valueX, y, { align: "right" });
    y += 5;

    if (Number(cotizacion.descuento) > 0) {
      doc.text("Descuento:", totalsX, y);
      doc.text(`-$${fmtMoney(cotizacion.descuento)}`, valueX, y, { align: "right" });
      y += 5;
    }

    doc.setFillColor(225, 14, 29);
    doc.rect(totalsX - 2, y - 2, totalsW, 9, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("TOTAL:", totalsX, y + 4);
    doc.text(`$${fmtMoney(cotizacion.total)}`, valueX, y + 4, { align: "right" });

    // ---- Notas ----
    if (cotizacion.notas) {
      y += 14;
      doc.setTextColor(GRAY_MED);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text("NOTAS", margin, y);
      y += 4;
      doc.setTextColor(GRAY_DARK);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      const notas = doc.splitTextToSize(texto(cotizacion.notas), contentW);
      doc.text(notas.slice(0, 6), margin, y);
    }

    // ---- Pie ----
    const footerY = 260;
    doc.setDrawColor(GRAY_LIGHT);
    doc.line(margin, footerY, pageW - margin, footerY);
    doc.setTextColor(GRAY_MED);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("PROAUTO Taller SV  -  8 Av Sur Entre 27 y 29 Calle Pte, Santa Ana", pageW / 2, footerY + 5, { align: "center" });
    doc.text("Tel: 6866-0952 / 2406-8129", pageW / 2, footerY + 9, { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.setTextColor(RED);
    doc.setFontSize(9);
    doc.text("Gracias por preferirnos!", pageW / 2, footerY + 15, { align: "center" });

    const pdfBase64 = abToBase64(doc.output('arraybuffer'));

    // ---- Correo con el PDF adjunto ----
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('gmail');

    const subject = `Cotizacion ${numero} - PROAUTO Taller SV`;
    const encodedSubject = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;

    const bodyText = `Estimado/a ${cliente?.nombre_completo || ""},\n\n` +
      `Adjunto encontrara la cotizacion ${numero} por un total de $${fmtMoney(cotizacion.total)}.\n` +
      `Tiene una vigencia de ${cotizacion.vigencia_dias || 15} dias.\n\n` +
      `Si tiene alguna consulta, no dude en contactarnos.\n\n` +
      `Gracias por preferirnos!\n\nPROAUTO Taller SV\nTel: 6866-0952 / 2406-8129`;

    const boundary = 'proauto_cot_' + Math.random().toString(36).substring(2);
    const bodyB64 = btoa(unescape(encodeURIComponent(bodyText)));

    const rawMessage = [
      `To: ${destinatario}`,
      `From: PROAUTO Taller SV <me>`,
      `Subject: ${encodedSubject}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/plain; charset=UTF-8`,
      `Content-Transfer-Encoding: base64`,
      ``,
      bodyB64,
      ``,
      `--${boundary}`,
      `Content-Type: application/pdf; name="Cotizacion_${numero}.pdf"`,
      `Content-Transfer-Encoding: base64`,
      `Content-Disposition: attachment; filename="Cotizacion_${numero}.pdf"`,
      ``,
      pdfBase64,
      ``,
      `--${boundary}--`,
    ].join('\r\n');

    const encodedMessage = btoa(rawMessage)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const response = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: encodedMessage }),
        signal: AbortSignal.timeout(30000),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      return Response.json({ error: `Gmail API error: ${errorText}` }, { status: 500 });
    }

    const result = await response.json();
    return Response.json({ success: true, messageId: result.id });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}