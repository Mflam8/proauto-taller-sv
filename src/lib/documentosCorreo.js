// Arma los datos que viajan al servidor para enviar una cotización o una factura por correo.
// Se usa igual desde la lista y desde el detalle, para que el correo salga idéntico.

// Número visible de la cotización, sin duplicar el prefijo COT-.
export function numeroCotizacion(cotizacion) {
  const base = String(cotizacion?.numero_cotizacion || cotizacion?.id?.slice(0, 8) || "").trim();
  if (!base) return "COT";
  // Las cotizaciones guardadas sin internet llevan un número provisional hasta sincronizarse.
  if (base.toUpperCase().startsWith("COT-TEMP")) return "Sin número";
  return base.toUpperCase().startsWith("COT-") ? base : `COT-${base}`;
}

const datosCliente = (cliente) =>
  cliente
    ? {
        nombre_completo: cliente.nombre_completo,
        telefono: cliente.telefono,
        email: cliente.email,
      }
    : null;

const datosVehiculo = (vehiculo) =>
  vehiculo
    ? {
        marca: vehiculo.marca,
        modelo: vehiculo.modelo,
        placa: vehiculo.placa,
        anio: vehiculo.anio,
        color: vehiculo.color,
      }
    : null;

export function payloadCotizacion(cotizacion, cliente, vehiculo, correo) {
  return {
    to: correo,
    cotizacion: {
      id: cotizacion.id,
      numero_cotizacion: cotizacion.numero_cotizacion,
      fecha: cotizacion.created_date || new Date().toISOString(),
      version: cotizacion.version || 1,
      vigencia_dias: cotizacion.vigencia_dias || 15,
      servicios: cotizacion.servicios || [],
      subtotal: cotizacion.subtotal || 0,
      descuento: cotizacion.descuento || 0,
      total: cotizacion.total || 0,
      notas: cotizacion.notas || "",
      estado: cotizacion.estado || "Pendiente",
    },
    cliente: datosCliente(cliente),
    vehiculo: datosVehiculo(vehiculo),
  };
}

export function payloadFactura(factura, cliente, vehiculo, correo, items) {
  return {
    to: correo,
    factura: {
      id: factura.id,
      numero_factura: factura.numero_factura,
      fecha_emision: factura.fecha_emision,
      fecha_vencimiento: factura.fecha_vencimiento,
      forma_pago: factura.forma_pago,
      items: items || factura.items || [],
      subtotal: factura.subtotal || 0,
      importe_neto: factura.importe_neto,
      iva: factura.iva || 0,
      total: factura.total || 0,
      monto_pagado: factura.monto_pagado || 0,
      saldo_pendiente: factura.saldo_pendiente,
      estado_pago: factura.estado_pago,
    },
    cliente: datosCliente(cliente),
    vehiculo: datosVehiculo(vehiculo),
  };
}