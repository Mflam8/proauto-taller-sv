// Trabajo sin conexión para PROAUTO.
// - Guarda copias de las listas que se consultan en el teléfono (caché local).
// - Encola en el teléfono lo que se registra sin internet y lo sincroniza al reconectar,
//   sin duplicar registros (cada operación lleva su propia clave).
import { base44 } from "@/api/base44Client";
import { payloadCotizacion } from "@/lib/documentosCorreo";
import { revisarEdicionCotizacion } from "@/lib/cotizacionEditable";

const CLAVE_COLA = "proauto_cola_sync_v1";
const PREFIJO_CACHE = "proauto_cache_v1:";
const EVENTO_COLA = "proauto-cola-cambio";

export const EVENTO_COLA_CAMBIO = EVENTO_COLA;

export const estaEnLinea = () =>
  typeof navigator === "undefined" ? true : navigator.onLine !== false;

const leerJSON = (clave, respaldo) => {
  try {
    const raw = localStorage.getItem(clave);
    return raw ? JSON.parse(raw) : respaldo;
  } catch {
    return respaldo;
  }
};

const escribirJSON = (clave, valor) => {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // sin espacio o navegador restringido: seguimos en línea
  }
};

// ---------- Caché de consultas ----------
export function guardarCache(clave, datos) {
  escribirJSON(PREFIJO_CACHE + clave, { fecha: new Date().toISOString(), datos });
}

export function leerCache(clave) {
  return leerJSON(PREFIJO_CACHE + clave, null);
}

export const fechaCache = (clave) => leerCache(clave)?.fecha || null;

export async function cargarConCache(clave, cargar) {
  const cache = leerCache(clave);
  if (!estaEnLinea()) {
    if (cache?.datos) return cache.datos;
    throw new Error("Sin conexión y sin datos guardados en este teléfono.");
  }
  try {
    const datos = await cargar();
    guardarCache(clave, datos);
    return datos;
  } catch (error) {
    if (cache?.datos) return cache.datos;
    throw error;
  }
}

// ---------- Cola de registros pendientes ----------
export function leerCola() {
  const cola = leerJSON(CLAVE_COLA, []);
  return Array.isArray(cola) ? cola : [];
}

function guardarCola(cola) {
  escribirJSON(CLAVE_COLA, cola);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_COLA));
}

export function encolar(operacion) {
  const item = {
    id: crypto.randomUUID(),
    creado: new Date().toISOString(),
    intentos: 0,
    ...operacion,
  };
  guardarCola([...leerCola(), item]);
  return item;
}

function quitarDeCola(id) {
  guardarCola(leerCola().filter((op) => op.id !== id));
}

function actualizarOperacion(id, cambios) {
  guardarCola(leerCola().map((op) => op.id === id ? { ...op, ...cambios } : op));
}

function marcarError(id, mensaje) {
  guardarCola(
    leerCola().map((op) =>
      op.id === id ? { ...op, intentos: (op.intentos || 0) + 1, error: mensaje } : op
    )
  );
}

export const esErrorDeRed = (error) => {
  if (!estaEnLinea()) return true;
  const mensaje = String(error?.message || error || "").toLowerCase();
  return (
    mensaje.includes("failed to fetch") ||
    mensaje.includes("fetch failed") ||
    mensaje.includes("load failed") ||
    mensaje.includes("network") ||
    mensaje.includes("offline")
  );
};

async function ejecutarOperacion(op) {
  if (op.tipo === "cotizacion-crear") {
    const datos = { ...op.datos };
    // Reserva el número una sola vez y lo conserva para que los reintentos no creen duplicados.
    if (!datos.numero_cotizacion || String(datos.numero_cotizacion).startsWith("COT-TEMP")) {
      const res = await base44.functions.invoke("generarNumeroCotizacion", {});
      if (!res.data?.numero_cotizacion) throw new Error("No se pudo asignar el número de cotización.");
      datos.numero_cotizacion = res.data.numero_cotizacion;
      actualizarOperacion(op.id, { datos });
      op.datos = datos;
    }
    const existentes = await base44.entities.Cotizacion.filter({
      numero_cotizacion: datos.numero_cotizacion,
    });
    const cotizacion = existentes[0] || await base44.entities.Cotizacion.create(datos);

    const erroresAcciones = [];
    if (!op.correoInternoEnviado) {
      try {
        const [cliente, vehiculo] = await Promise.all([
          base44.entities.Cliente.get(cotizacion.cliente_id),
          base44.entities.Vehiculo.get(cotizacion.vehiculo_id),
        ]);
        const envio = await base44.functions.invoke(
          "enviarCotizacionPDF",
          payloadCotizacion(cotizacion, cliente, vehiculo, "proautotallersv@gmail.com")
        );
        if (envio.data?.error) throw new Error(envio.data.error);
        actualizarOperacion(op.id, { correoInternoEnviado: true });
        op.correoInternoEnviado = true;
      } catch (error) {
        erroresAcciones.push(`Correo: ${error?.response?.data?.error || error?.message || "falló el envío"}`);
      }
    }
    if (!op.driveArchivado) {
      try {
        const archivo = await base44.functions.invoke("archivarCotizacionDrive", { cotizacion_id: cotizacion.id });
        if (archivo.data?.error) throw new Error(archivo.data.error);
        actualizarOperacion(op.id, { driveArchivado: true });
        op.driveArchivado = true;
      } catch (error) {
        erroresAcciones.push(`Drive: ${error?.response?.data?.error || error?.message || "falló el archivo"}`);
      }
    }
    if (erroresAcciones.length) throw new Error(erroresAcciones.join(". "));
    return;
  }
  if (op.tipo === "cotizacion-actualizar") {
    if (!op.cotizacionActualizada) {
      const revision = await revisarEdicionCotizacion(op.registro_id);
      if (!revision.editable) {
        throw new Error("La cotización ya no está pendiente y sin factura, por eso no se aplicó la edición.");
      }
      await base44.entities.Cotizacion.update(op.registro_id, op.datos);
      actualizarOperacion(op.id, { cotizacionActualizada: true });
      op.cotizacionActualizada = true;
    }

    const cotizacion = await base44.entities.Cotizacion.get(op.registro_id);
    const erroresAcciones = [];
    if (!op.correoInternoEnviado) {
      try {
        const [cliente, vehiculo] = await Promise.all([
          base44.entities.Cliente.get(cotizacion.cliente_id),
          base44.entities.Vehiculo.get(cotizacion.vehiculo_id),
        ]);
        const envio = await base44.functions.invoke(
          "enviarCotizacionPDF",
          payloadCotizacion(cotizacion, cliente, vehiculo, "proautotallersv@gmail.com")
        );
        if (envio.data?.error) throw new Error(envio.data.error);
        actualizarOperacion(op.id, { correoInternoEnviado: true });
        op.correoInternoEnviado = true;
      } catch (error) {
        erroresAcciones.push(`Correo: ${error?.response?.data?.error || error?.message || "falló el envío"}`);
      }
    }
    if (!op.driveArchivado) {
      try {
        const archivo = await base44.functions.invoke("archivarCotizacionDrive", {
          cotizacion_id: cotizacion.id,
          refresh: true,
        });
        if (archivo.data?.error) throw new Error(archivo.data.error);
        actualizarOperacion(op.id, { driveArchivado: true });
        op.driveArchivado = true;
      } catch (error) {
        erroresAcciones.push(`Drive: ${error?.response?.data?.error || error?.message || "falló el archivo"}`);
      }
    }
    if (erroresAcciones.length) throw new Error(erroresAcciones.join(". "));
    return;
  }
  if (op.tipo === "pago") {
    // registrarPago deduplica por idempotencia_id: reintentar nunca cobra dos veces.
    const res = await base44.functions.invoke("registrarPago", op.payload);
    if (res.data?.error) throw new Error(res.data.error);
    return;
  }
  if (op.tipo === "correo") {
    const res = await base44.functions.invoke(op.funcion, op.payload);
    if (res.data?.error) throw new Error(res.data.error);
    return;
  }
  throw new Error(`Operación pendiente desconocida: ${op.tipo}`);
}

let sincronizando = false;

export async function sincronizarCola() {
  if (sincronizando || !estaEnLinea()) {
    return { procesados: 0, fallidos: 0, pendientes: leerCola().length };
  }
  sincronizando = true;
  let procesados = 0;
  let fallidos = 0;
  try {
    for (const op of leerCola()) {
      try {
        await ejecutarOperacion(op);
        procesados += 1;
        quitarDeCola(op.id);
      } catch (error) {
        fallidos += 1;
        marcarError(op.id, error?.message || "No se pudo sincronizar");
        break; // conserva el orden; se reintenta al reconectar
      }
    }
  } finally {
    sincronizando = false;
  }
  return { procesados, fallidos, pendientes: leerCola().length };
}

// Cotizaciones guardadas en el teléfono que todavía no llegan al sistema.
export function cotizacionesPendientes() {
  return leerCola()
    .filter((op) => op.tipo === "cotizacion-crear")
    .map((op) => ({ ...op.datos, id: op.id, created_date: op.creado, _pendiente: true }));
}

export function correosPendientes() {
  return leerCola().filter((op) => op.tipo === "correo");
}

export function descartarOperacion(id) {
  quitarDeCola(id);
}