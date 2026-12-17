// Dibuja el PDF de una cotización. Se usa igual para enviarlo por correo y para descargarlo.
import { abToBase64, fmtDate, fmtMoney, texto, cargarLogoDataUrl } from './pdfComun.ts';

const RED = "#e10e1d";
const DARK = "#1A1A1A";
const GRAY_DARK = "#424242";
const GRAY_MED = "#757575";
const GRAY_LIGHT = "#E8E8E8";

// Número visible de la cotización, sin duplicar el prefijo COT-.
export function numeroVisible(cotizacion: any): string {
  const base = String(cotizacion?.numero_cotizacion || cotizacion?.id?.slice(0, 8) || "N/A");
  return base.toUpperCase().startsWith("COT-") ? base : `COT-${base}`;
}

// Recibe el constructor de jsPDF para no depender de la resolución de paquetes en los módulos compartidos.
export async function construirCotizacionPdf(
  jsPDF: any,
  { cotizacion, cliente, vehiculo }: { cotizacion: any; cliente: any; vehiculo: any }
): Promise<string> {
  const numero = numeroVisible(cotizacion);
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
  doc.setFontSize(19);
  doc.text("PROAUTO TALLER SV", margin + 36, 16);
  doc.setFontSize(7.2);
  doc.setFont("helvetica", "bold");
  doc.text("Mecánica general | Enderezado y pintura | Diagnóstico computarizado", margin + 36, 25);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("8 Av Sur Entre 27 y 29 Calle Pte, Santa Ana", margin + 36, 32);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.text("COTIZACIÓN", pageW - margin, 18, { align: "right" });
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
  if (vehiculo) doc.text("VEHÍCULO", pageW / 2 + 5, y);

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
    if (vehiculo.anio) doc.text(`Año: ${vehiculo.anio}`, pageW / 2 + 5, y + 4);
  }

  // ---- Vigencia y versión ----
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

  if (Number(cotizacion.version) > 1) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(GRAY_MED);
    doc.text("VERSION:", pageW - margin - 30, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(DARK);
    doc.text(String(cotizacion.version), pageW - margin, y, { align: "right" });
  }

  // ---- Servicios ----
  y += 6;
  const colCant = 18;
  const colDesc = contentW - colCant - 30;
  const contentBottom = 242;
  const lineHeight = 4.5;

  const dibujarEncabezadoServicios = () => {
    doc.setFillColor(225, 14, 29);
    doc.rect(margin, y, contentW, 7, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("CANT.", margin + 2, y + 5);
    doc.text("DESCRIPCIÓN", margin + colCant + 2, y + 5);
    doc.text("P. UNIT.", margin + contentW - 2, y + 5, { align: "right" });
    y += 7;
  };

  const paginaNueva = (repetirEncabezado = false) => {
    doc.addPage();
    y = 20;
    if (repetirEncabezado) dibujarEncabezadoServicios();
  };

  const asegurarEspacio = (alto: number) => {
    if (y + alto > contentBottom) paginaNueva();
  };

  dibujarEncabezadoServicios();
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  const servicios = cotizacion.servicios || [];
  servicios.forEach((servicio: any, i: number) => {
    const nombre = texto(servicio.nombre || "").trim();
    const detalle = texto(servicio.descripcion || "").trim();
    const descripcion = nombre && detalle && nombre !== detalle
      ? `${nombre}: ${detalle}`
      : nombre || detalle || "Servicio";
    const lineas = doc.splitTextToSize(descripcion, colDesc - 4);
    let indiceLinea = 0;
    let primerFragmento = true;

    while (indiceLinea < lineas.length) {
      if (contentBottom - y < lineHeight + 2) paginaNueva(true);
      const maxLineas = Math.max(1, Math.floor((contentBottom - y - 2) / lineHeight));
      const fragmento = lineas.slice(indiceLinea, indiceLinea + maxLineas);
      const altoFila = fragmento.length * lineHeight + 2;

      if (i % 2 === 1) {
        doc.setFillColor(245, 245, 245);
        doc.rect(margin, y, contentW, altoFila, 'F');
      }
      doc.setDrawColor(GRAY_LIGHT);
      doc.rect(margin, y, contentW, altoFila);
      doc.setTextColor(DARK);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(fragmento, margin + colCant + 2, y + 4.5);

      if (primerFragmento) {
        doc.text("1", margin + 2, y + 4.5);
        doc.text(fmtMoney(servicio.precio), margin + contentW - 2, y + 4.5, { align: "right" });
        primerFragmento = false;
      }

      y += altoFila;
      indiceLinea += fragmento.length;
      if (indiceLinea < lineas.length) paginaNueva(true);
    }
  });

  // ---- Totales ----
  const altoTotales = 5 + (Number(cotizacion.descuento) > 0 ? 5 : 0) + 12;
  asegurarEspacio(altoTotales + 5);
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
  y += 11;

  // ---- Notas ----
  if (cotizacion.notas) {
    if (y + 14 + lineHeight > contentBottom) paginaNueva();
    else y += 9;

    doc.setTextColor(GRAY_MED);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("NOTAS", margin, y);
    y += 4;

    const lineasNotas = doc.splitTextToSize(texto(cotizacion.notas), contentW);
    let indiceNota = 0;
    while (indiceNota < lineasNotas.length) {
      if (contentBottom - y < lineHeight) {
        paginaNueva();
        doc.setTextColor(GRAY_MED);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.text("NOTAS (CONTINUACIÓN)", margin, y);
        y += 4;
      }
      const lineasDisponibles = Math.max(1, Math.floor((contentBottom - y) / lineHeight));
      const fragmento = lineasNotas.slice(indiceNota, indiceNota + lineasDisponibles);
      doc.setTextColor(GRAY_DARK);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(fragmento, margin, y);
      y += fragmento.length * lineHeight;
      indiceNota += fragmento.length;
    }
  }

  // ---- Pie en todas las páginas ----
  const totalPaginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= totalPaginas; pagina += 1) {
    doc.setPage(pagina);
    const footerY = 260;
    doc.setDrawColor(GRAY_LIGHT);
    doc.line(margin, footerY, pageW - margin, footerY);
    doc.setTextColor(GRAY_MED);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("PROAUTO TALLER SV  -  8 Av Sur Entre 27 y 29 Calle Pte, Santa Ana", pageW / 2, footerY + 5, { align: "center" });
    doc.text("Tel: 6866-0952 / 2406-8129", pageW / 2, footerY + 9, { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.setTextColor(RED);
    doc.setFontSize(9);
    doc.text("¡Gracias por preferirnos!", pageW / 2, footerY + 15, { align: "center" });
  }

  return abToBase64(doc.output('arraybuffer'));
}