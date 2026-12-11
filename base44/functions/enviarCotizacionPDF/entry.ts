import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { jsPDF } from 'npm:jspdf@4.2.1';
import { normalizarCorreo } from '../../shared/destinatario.ts';
import { fmtMoney, texto } from '../../shared/pdfComun.ts';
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
    const { to, cotizacion, cliente, vehiculo } = body;
    if (!to || !cotizacion) return Response.json({ error: 'Faltan campos requeridos' }, { status: 400 });

    const destinatario = normalizarCorreo(to);
    if (!destinatario) return Response.json({ error: 'Correo de destinatario inválido' }, { status: 400 });

    const numero = numeroVisible(cotizacion);

    const pdfBase64 = await construirCotizacionPdf(jsPDF, {
      cotizacion,
      cliente,
      vehiculo,
    });

    // ---- Correo con el PDF adjunto ----
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('gmail');

    const subject = `Cotización ${numero} - PROAUTO Taller SV`;
    const encodedSubject = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;

    const bodyText = `Estimado/a ${texto(cliente?.nombre_completo || "")},\n\n` +
      `Adjunto encontrará la cotización ${numero} por un total de $${fmtMoney(cotizacion.total)}.\n` +
      `Tiene una vigencia de ${cotizacion.vigencia_dias || 15} días.\n\n` +
      `Si tiene alguna consulta, no dude en contactarnos.\n\n` +
      `¡Gracias por preferirnos!\n\nPROAUTO Taller SV\nTel: 6866-0952 / 2406-8129`;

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
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}