import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { jsPDF } from 'npm:jspdf@4.2.1';
import { construirCotizacionPdf, numeroVisible } from '../../shared/cotizacionPdf.ts';

const DRIVE_FOLDER_ID = '1ioXV_TvqeBteUH8z4JLPjSS17eM4BW6K';

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((error: any) =>
      error.status === 401 ? null : Promise.reject(error)
    );
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'jefe_taller'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const cotizacionId = typeof body.cotizacion_id === 'string' ? body.cotizacion_id.trim() : '';
    const refrescar = body.refresh === true;
    if (!cotizacionId) return Response.json({ error: 'Falta la cotización' }, { status: 400 });

    const cotizacion = await base44.entities.Cotizacion.get(cotizacionId).catch((error: any) =>
      error.status === 404 ? null : Promise.reject(error)
    );
    if (!cotizacion) return Response.json({ error: 'Cotización no encontrada' }, { status: 404 });
    if (cotizacion.drive_file_id && cotizacion.drive_web_view_link && !refrescar) {
      return Response.json({
        success: true,
        already_archived: true,
        drive_file_id: cotizacion.drive_file_id,
        drive_web_view_link: cotizacion.drive_web_view_link,
      });
    }

    const [cliente, vehiculo] = await Promise.all([
      cotizacion.cliente_id
        ? base44.entities.Cliente.get(cotizacion.cliente_id).catch((error: any) =>
            error.status === 404 ? null : Promise.reject(error)
          )
        : Promise.resolve(null),
      cotizacion.vehiculo_id
        ? base44.entities.Vehiculo.get(cotizacion.vehiculo_id).catch((error: any) =>
            error.status === 404 ? null : Promise.reject(error)
          )
        : Promise.resolve(null),
    ]);

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    let fileId = cotizacion.drive_file_id;
    let webViewLink = cotizacion.drive_web_view_link;

    if (fileId && refrescar) {
      const pdfBase64 = await construirCotizacionPdf(jsPDF, {
        cotizacion: { ...cotizacion, fecha: cotizacion.created_date },
        cliente,
        vehiculo,
      });
      const pdfBytes = Uint8Array.from(atob(pdfBase64), (character) => character.charCodeAt(0));
      const updateResponse = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&supportsAllDrives=true&fields=id,webViewLink`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/pdf',
          },
          body: new Blob([pdfBytes], { type: 'application/pdf' }),
          signal: AbortSignal.timeout(30000),
        }
      );
      if (!updateResponse.ok) {
        return Response.json({ error: `Google Drive no pudo actualizar el PDF: ${await updateResponse.text()}` }, { status: 502 });
      }
      const updatedFile = await updateResponse.json();
      webViewLink = updatedFile.webViewLink || webViewLink || `https://drive.google.com/file/d/${fileId}/view?usp=sharing`;
    }

    if (!fileId) {
      const pdfBase64 = await construirCotizacionPdf(jsPDF, {
        cotizacion: { ...cotizacion, fecha: cotizacion.created_date },
        cliente,
        vehiculo,
      });
      const pdfBytes = Uint8Array.from(atob(pdfBase64), (character) => character.charCodeAt(0));
      const boundary = `proauto_drive_${crypto.randomUUID()}`;
      const metadata = JSON.stringify({
        name: `Cotizacion_${numeroVisible(cotizacion)}.pdf`,
        mimeType: 'application/pdf',
        parents: [DRIVE_FOLDER_ID],
      });
      const prefix = new TextEncoder().encode(
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
        `--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`
      );
      const suffix = new TextEncoder().encode(`\r\n--${boundary}--`);
      const multipartBody = new Blob([prefix, pdfBytes, suffix]);
      const uploadResponse = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: multipartBody,
          signal: AbortSignal.timeout(30000),
        }
      );
      if (!uploadResponse.ok) {
        return Response.json({ error: `Google Drive no pudo guardar el PDF: ${await uploadResponse.text()}` }, { status: 502 });
      }

      const uploadedFile = await uploadResponse.json();
      if (!uploadedFile.id) return Response.json({ error: 'Google Drive no devolvió el ID del archivo.' }, { status: 502 });
      fileId = uploadedFile.id;
      webViewLink = uploadedFile.webViewLink || `https://drive.google.com/file/d/${fileId}/view?usp=sharing`;
      await base44.entities.Cotizacion.update(cotizacion.id, { drive_file_id: fileId });
    }

    const permissionsUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?fields=permissions(id,type,role)&supportsAllDrives=true`;
    const permissionsResponse = await fetch(permissionsUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!permissionsResponse.ok) {
      return Response.json({ error: `No se pudo verificar el acceso del PDF: ${await permissionsResponse.text()}` }, { status: 502 });
    }

    const permissionsData = await permissionsResponse.json();
    const linkViewerExists = (permissionsData.permissions || []).some(
      (permission: any) => permission.type === 'anyone' && permission.role === 'reader'
    );
    if (!linkViewerExists) {
      const shareResponse = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?supportsAllDrives=true&fields=id`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ type: 'anyone', role: 'reader', allowFileDiscovery: false }),
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!shareResponse.ok) {
        return Response.json({ error: `No se pudo habilitar el acceso por enlace: ${await shareResponse.text()}` }, { status: 502 });
      }
    }

    webViewLink = webViewLink || `https://drive.google.com/file/d/${fileId}/view?usp=sharing`;
    await base44.entities.Cotizacion.update(cotizacion.id, {
      drive_file_id: fileId,
      drive_web_view_link: webViewLink,
    });

    return Response.json({
      success: true,
      drive_file_id: fileId,
      drive_web_view_link: webViewLink,
    });
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}