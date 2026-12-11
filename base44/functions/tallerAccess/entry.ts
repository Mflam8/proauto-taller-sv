import { createClientFromRequest } from "npm:@base44/sdk@0.8.53";
import { validarRecepcionFactura } from "../../shared/recepcionFactura.ts";

// Employee profiles are authoritative. Never trust a role supplied by the browser.
// SUPER ADMIN (gerencia) se reconoce por correo. Perfiles de ficha: admin, tecnico, pintura, sin_acceso.
export const OWNERS = ["mayaflamenco89@gmail.com", "proautotallersv@gmail.com"];
export const PROFILES = ["sin_acceso", "admin", "tecnico", "pintura", "jefe_taller", "recepcion_cobros"];
export const LEGACY_ADMIN = ["jefe_taller", "recepcion_cobros"];
export const esPerfilAdmin = (p) => p === "admin" || LEGACY_ADMIN.includes(p);
export const normalize = (s) => String(s || "").trim().toLowerCase();
export const pick = (record, fields) => Object.fromEntries(fields.filter(k => record[k] !== undefined).map(k => [k, record[k]]));
export const fail = (message = "No tienes permiso para esta acción.", status = 403) => { throw Object.assign(new Error(message), { status }); };
const META = ["id", "created_date", "updated_date"];
export const PUBLIC_FIELDS = {
  TrabajoExpediente: [...META, "expediente_id", "descripcion", "tecnico_id", "tecnico_nombre", "tipo", "cantidad", "fecha_inicio", "fecha_fin", "evidencia_urls", "prueba_final", "estado", "notas"],
  Expediente: [...META, "numero_expediente", "cliente_id", "vehiculo_id", "fecha_ingreso", "fecha_promesa_entrega", "fecha_salida", "kilometraje_entrada", "kilometraje_salida", "motivo_visita", "sintomas_cliente", "indicaciones_cliente", "estado_interno", "estado_cliente", "observaciones", "fotos"],
  Vehiculo: [...META, "cliente_id", "placa", "marca", "modelo", "anio", "color", "tipo_vehiculo", "motor", "cilindrada", "tipo_combustible", "kilometraje_actual", "estado_actual", "fotos"],
  Cliente: [...META, "nombre_completo"],
  Empleado: [...META, "nombre_completo", "tipo", "cargo", "activo"],
  Inspeccion: null,
  Diagnostico: [...META, "expediente_id", "vehiculo_id", "tecnico_id", "tecnico_nombre", "fecha", "diagnostico_inicial", "diagnostico_final", "fallas_detectadas", "recomendaciones", "fotos", "estado"],
  MaterialTrabajo: [...META, "expediente_id", "trabajo_id", "descripcion", "numero_parte", "cantidad", "origen", "estado", "foto_urls"],
  Asistencia: [...META, "empleado_email", "empleado_nombre", "tipo", "fecha_hora", "fecha_sv", "distancia_metros", "verificado"],
};
export const SCHEMA_FIELDS = {"Asistencia":["empleado_email","empleado_nombre","tipo","fecha_hora","fecha_sv","latitud","longitud","distancia_metros","verificado","notas"],"ConfigTaller":["nombre","latitud","longitud","radio_metros","actualizado_por","fecha_actualizacion"],"AjustePrecioTrabajo":["trabajo_id","expediente_id","catalogo_precio_id","precio_sugerido","precio_aprobado","motivo","aprobado_por_id","aprobado_por_nombre","fecha"],"CajaChica":["expediente_id","concepto","tipo","categoria","monto","proveedor","registrado_por","fecha","comprobante_url","notas"],"CatalogoPrecio":["codigo_catalogo","rubro","descripcion","precio_base","precio_verificado","fuente","origen","activo"],"Cliente":["nombre_completo","telefono","whatsapp","email","dui","nit","direccion","tipo_cliente","nombre_empresa","notas","activo","legacy_customer_id","legacy_customer_code","legacy_nombre_legal","legacy_saldo","legacy_forma_pago","legacy_raw_table"],"ContactoWeb":["nombre","apellido","telefono","correo","mensaje","leido"],"ControlFactura":["numero_control","evento","factura_id","numero_factura","cliente_nombre","vehiculo_desc","expediente_id","monto_total","usuario_email","usuario_nombre","fecha_evento"],"Cotizacion":["numero_cotizacion","cliente_id","vehiculo_id","servicios","subtotal","descuento","total","estado","fecha_aprobacion","metodo_aprobacion","notas","vigencia_dias","legacy_quote_id","legacy_customer_id","legacy_series","legacy_raw_table"],"Diagnostico":["expediente_id","vehiculo_id","tecnico_id","tecnico_nombre","fecha","diagnostico_inicial","diagnostico_final","fallas_detectadas","recomendaciones","fotos","estado"],"Empleado":["nombre_completo","telefono","email","cargo","tipo","especialidad","fecha_ingreso","fecha_nacimiento","dui","activo","notas","perfil_acceso","capacidades"],"Expediente":["numero_expediente","cotizacion_id","cliente_id","vehiculo_id","recibido_por_id","fecha_ingreso","fecha_promesa_entrega","fecha_salida","kilometraje_entrada","kilometraje_salida","motivo_visita","sintomas_cliente","indicaciones_cliente","estado_interno","estado_cliente","llaves_cantidad","llaves_observaciones","observaciones","fotos","total_cobrado","total_pagado","saldo_pendiente","trabajos_completados","diagnostico_documentado","evidencia_final","factura_generada","cierre_autorizado","recepcion_cliente"],"Factura":["numero_factura","expediente_id","orden_trabajo_id","cliente_id","vehiculo_id","forma_pago","aplica_iva","items","subtotal","importe_neto","iva","total","ganancia_mano_obra","estado_pago","motivo_cierre","excepcion_recepcion_motivo","excepcion_recepcion_autorizada_por","excepcion_recepcion_fecha","monto_pagado","saldo_pendiente","fecha_vencimiento","fecha_emision","legacy_invoice_id","legacy_invoice_number","legacy_customer_id","legacy_job_id","legacy_series","legacy_raw_table"],"Inspeccion":["expediente_id","vehiculo_id","cliente_id","realizada_por","fecha","kilometraje","aseguradora","orden_trabajo_referencia","vehiculo_agencia_importado","tipo_croquis","aire_acondicionado","direccion_hidraulica","alarma","estado_llantas","estado_luces","estado_vidrios","estado_pintura","estado_tapiceria","llanta_repuesto","herramientas","caja_herramientas","gato_mecanico","cables_corriente","documentos","accesorios_recibidos","evaluaciones","daños","fotos","firma_ingreso","observaciones","estado"],"ItemInventario":["codigo","nombre","descripcion","categoria","stock_actual","stock_minimo","precio_compra","precio_venta","proveedor_principal","ubicacion_fisica","activo"],"MaterialTrabajo":["expediente_id","trabajo_id","origen","item_inventario_id","catalogo_precio_id","descripcion","numero_parte","cantidad","costo_unitario","costo_total","proveedor_nombre","estado","foto_urls","proveedor_id","comprobante_url","registrado_por","fecha_registro","notas"],"MovimientoInventario":["item_inventario_id","tipo_movimiento","cantidad","motivo","orden_trabajo_id","costo_unitario","responsable","notas"],"OrdenTrabajo":["numero_orden","cotizacion_id","cliente_id","vehiculo_id","tecnico_asignado_id","estado","progreso_porcentaje","servicios_realizados","fecha_entrada","fecha_estimada_entrega","fecha_entrega_real","kilometraje_entrada","notas_internas","legacy_job_id","legacy_job_number","legacy_customer_id","legacy_invoice_id","legacy_raw_table"],"Pago":["factura_id","monto","metodo_pago","referencia","fecha_pago","fecha_remesa","recibido_por","notas","legacy_payment_id","legacy_invoice_id","legacy_customer_id","legacy_raw_table"],"Proveedor":["nombre","contacto_principal","telefono","email","direccion","productos_suministrados","terminos_pago","notas","activo"],"Gasto":["categoria","concepto","proveedor","monto","forma_pago","metodo_pago","numero_factura","fecha_compra","expediente_id","monto_pagado","saldo_pendiente","estado_pago","pagos","notas"],"Servicio":["nombre","descripcion","categoria","precio_base","tiempo_estimado_horas","activo","legacy_item_id","legacy_code_family","legacy_barcode","legacy_precio_lista1","legacy_raw_table"],"TrabajoExpediente":["expediente_id","descripcion","tecnico_id","tecnico_nombre","tipo","cantidad","precio_unitario","subtotal","catalogo_precio_id","precio_sugerido","origen_precio","precio_ajustado_por","motivo_ajuste_precio","fecha_ajuste_precio","fecha_inicio","fecha_fin","evidencia_urls","prueba_final","estado","aprobado_cliente","notas"],"Vehiculo":["cliente_id","placa","poliza","marca","modelo","anio","color","vin","tipo_vehiculo","motor","cilindrada","tipo_combustible","kilometraje_actual","estado_actual","fotos","notas"]};
PUBLIC_FIELDS.Inspeccion = [...META, ...SCHEMA_FIELDS.Inspeccion.filter(k => k !== "firma_ingreso")];
const READ = {
  admin: ["Cliente", "Vehiculo", "Expediente", "TrabajoExpediente", "Inspeccion", "Diagnostico", "OrdenTrabajo", "Factura", "Cotizacion", "Empleado", "CatalogoPrecio", "Servicio", "MaterialTrabajo", "ItemInventario", "Proveedor", "AjustePrecioTrabajo", "Asistencia", "Pago", "MovimientoInventario"],
  tecnico: Object.keys(PUBLIC_FIELDS),
  pintura: Object.keys(PUBLIC_FIELDS),
};
// Movimientos de efectivo del taller: un perfil Admin solo los consulta si tiene habilitada la capacidad de cobros.
const READ_CAP = { Gasto: "registrar_cobros", CajaChica: "registrar_cobros" };
export const isTechnician = p => ["tecnico", "pintura"].includes(p);
export function resolveActor(user, employees) {
  if (!user?.email) fail("Inicia sesión.", 401);
  if (OWNERS.includes(normalize(user.email))) return { profile: "gerencia", user, employee: null };
  const matches = employees.filter(e => normalize(e.email) === normalize(user.email));
  if (matches.length !== 1 || matches[0].activo !== true || !PROFILES.includes(matches[0].perfil_acceso) || matches[0].perfil_acceso === "sin_acceso") fail("Tu acceso no está habilitado. Contacta a la gerencia.");
  return { profile: esPerfilAdmin(matches[0].perfil_acceso) ? "admin" : matches[0].perfil_acceso, user, employee: matches[0] };
}
// Capacidad efectiva: el interruptor individual manda; si no se ha definido, habilitada por el perfil Admin.
export function capOk(actor, key) {
  if (actor.profile === "gerencia") return true;
  const caps = actor.employee?.capacidades;
  if (caps && typeof caps === "object" && Object.hasOwn(caps, key)) return caps[key] === true;
  return true;
}
const needCap = (actor, key) => { if (!capOk(actor, key)) fail("No tienes esta capacidad habilitada. Pide a la gerencia que la active."); };
export async function allRecords(entity) {
  const rows = [];
  for (let skip = 0; skip < 100000; skip += 500) {
    const batch = await entity.list("id", 500, skip);
    rows.push(...batch);
    if (batch.length < 500) return rows;
  }
  fail("La consulta necesita paginación adicional.", 503);
}
const doneExp = e => ["Entregado", "Cerrado", "Cancelado"].includes(e.estado_interno);
export async function makeScope(db, actor) {
  if (!isTechnician(actor.profile)) return null;
  const jobs = await allRecords(db.TrabajoExpediente);
  const exps = await allRecords(db.Expediente);
  const assignedIds = new Set(jobs.filter(t => t.tecnico_id === actor.employee.id).map(t => t.expediente_id));
  const current = exps.filter(e => assignedIds.has(e.id) && !doneExp(e));
  const assignedExpIds = new Set(current.map(e => e.id));
  const assignedVehicleIds = new Set(current.map(e => e.vehiculo_id).filter(Boolean));
  const assignedHistory = exps.filter(e => assignedVehicleIds.has(e.vehiculo_id));
  return {
    expIds: new Set(exps.map(e => e.id)),
    assignedExpIds,
    vehicleIds: new Set(exps.map(e => e.vehiculo_id).filter(Boolean)),
    historyIds: new Set(assignedHistory.map(e => e.id)),
    clientIds: new Set(exps.map(e => e.cliente_id).filter(Boolean)),
  };
}
export function inScope(entity, row, scope, actor) {
  if (!scope) return true;
  if (entity === "Empleado") return row.id === actor.employee.id;
  if (entity === "Asistencia") return normalize(row.empleado_email) === normalize(actor.user.email);
  if (entity === "Cliente") return scope.clientIds.has(row.id);
  if (entity === "Vehiculo") return scope.vehicleIds.has(row.id);
  if (entity === "Expediente") return scope.expIds.has(row.id);
  if (entity === "Inspeccion") return scope.expIds.has(row.expediente_id);
  return scope.historyIds.has(row.expediente_id);
}
export function sanitize(entity, row, actor) {
  if (actor.profile === "gerencia") return row;
  if (entity === "Empleado") return pick(row, PUBLIC_FIELDS.Empleado);
  if (isTechnician(actor.profile)) return pick(row, PUBLIC_FIELDS[entity] || []);
  return row;
}
export function validateQuery(query, fields) {
  if (!query || typeof query !== "object" || Array.isArray(query)) fail("Filtro inválido.", 400);
  for (const [k, v] of Object.entries(query)) {
    if (!fields.includes(k) || (v !== null && typeof v === "object")) fail("Filtro no permitido.", 400);
  }
}
const matchesQuery = (r, q) => Object.entries(q).every(([k,v]) => r[k] === v);
const CAMPOS_PRECIO_TRABAJO = ["precio_unitario", "subtotal", "precio_sugerido", "origen_precio", "precio_ajustado_por", "motivo_ajuste_precio", "fecha_ajuste_precio", "catalogo_precio_id"];
export function enforceWrite(actor, entity, operation, data, old, scope) {
  const p = actor.profile;
  if (p === "gerencia") return;
  if (entity === "ConfigTaller") fail();
  if (operation === "delete" && entity !== "TrabajoExpediente") fail();
  const keys = Object.keys(data);
  if (p === "admin") {
    if (entity === "Proveedor") return;
    if (entity === "Empleado") {
      needCap(actor, "gestionar_empleados");
      if (operation === "create" && data.perfil_acceso === "admin") fail("Solo la gerencia puede asignar el perfil Admin.");
      if (operation !== "create" && keys.some(k => ["perfil_acceso", "capacidades"].includes(k))) fail("Solo la gerencia puede cambiar perfiles y permisos.");
      return;
    }
    if (entity === "Asistencia") {
      if (operation === "update" && capOk(actor, "gestionar_asistencia")) return;
      fail();
    }
    if (entity === "Cliente" || entity === "Vehiculo") {
      needCap(actor, "gestionar_clientes");
      return;
    }
    if (entity === "Inspeccion" || entity === "Diagnostico") return;
    if (entity === "Expediente") {
      needCap(actor, "asignar_trabajos");
      if (keys.some(k => ["total_pagado", "saldo_pendiente", "cierre_autorizado", "recepcion_cliente"].includes(k))) needCap(actor, "registrar_cobros");
      if (keys.some(k => ["total_cobrado", "factura_generada"].includes(k))) needCap(actor, "crear_facturas");
      return;
    }
    if (entity === "OrdenTrabajo") {
      needCap(actor, "asignar_trabajos");
      return;
    }
    if (entity === "TrabajoExpediente") {
      if (operation === "delete") {
        if (!capOk(actor, "asignar_trabajos") && !capOk(actor, "aprobar_trabajos")) fail();
        return;
      }
      if (keys.some(k => CAMPOS_PRECIO_TRABAJO.includes(k))) needCap(actor, "definir_precios");
      else if (!capOk(actor, "asignar_trabajos") && !capOk(actor, "aprobar_trabajos")) fail();
      return;
    }
    if (entity === "MaterialTrabajo") {
      if (keys.some(k => ["costo_unitario", "costo_total"].includes(k))) needCap(actor, "definir_precios");
      return;
    }
    if (entity === "Factura") {
      const CAMPOS_PAGO = ["monto_pagado", "estado_pago", "saldo_pendiente", "motivo_cierre"];
      if (operation === "update" && keys.some(k => ["excepcion_recepcion_motivo", "excepcion_recepcion_autorizada_por", "excepcion_recepcion_fecha"].includes(k))) fail("La excepción de recepción solo la puede corregir Gerencia.");
      if (operation === "update" && keys.length > 0 && keys.every(k => CAMPOS_PAGO.includes(k))) {
        needCap(actor, "registrar_cobros");
        return;
      }
      if (operation === "create") {
        needCap(actor, "crear_facturas");
        if ((data.monto_pagado || 0) !== 0 || (data.estado_pago && data.estado_pago !== "Pendiente")) fail("La factura nueva inicia pendiente de pago.", 400);
        return;
      }
      needCap(actor, "editar_facturas");
      const cobrada = old && ((old.monto_pagado || 0) > 0 || ["Pagada", "Cerrada", "Vencida"].includes(old.estado_pago));
      if (cobrada) fail("Solo se pueden editar facturas antes de ser cobradas.");
      return;
    }
    if (entity === "Pago") {
      if (operation === "create" && capOk(actor, "registrar_cobros")) return;
      fail();
    }
    if (entity === "Cotizacion") {
      needCap(actor, "crear_facturas");
      return;
    }
    if (["CatalogoPrecio", "Servicio", "AjustePrecioTrabajo"].includes(entity)) {
      needCap(actor, "definir_precios");
      return;
    }
    if (entity === "Gasto") {
      needCap(actor, "registrar_cobros");
      return;
    }
    fail();
  }
  if (isTechnician(p)) {
    const exp = old?.expediente_id || data.expediente_id;
    if (!scope?.expIds.has(exp)) fail();
    if (old && data.expediente_id && data.expediente_id !== old.expediente_id) fail();
    if (["TrabajoExpediente", "Diagnostico"].includes(entity) && !scope.assignedExpIds.has(exp)) fail();
    if (entity === "TrabajoExpediente") {
      if (operation !== "update" || old.tecnico_id !== actor.employee.id) fail();
      if (keys.some(k => !["estado","notas","evidencia_urls","prueba_final"].includes(k))) fail();
      if (data.estado && !["Pendiente","En Proceso","Completado"].includes(data.estado)) fail("Estado inválido.",400);
      return;
    }
    if (entity === "Inspeccion" || entity === "Diagnostico") return;
    fail();
  }
  fail();
}
export async function handleTaller(db, user, body) {
  const employees = await allRecords(db.Empleado);
  const actor = resolveActor(user, employees);
  if (body.action === "perfil") return { perfil_acceso: actor.profile, empleado_id: actor.employee?.id || null, empleado_nombre: actor.employee?.nombre_completo || user.full_name, capacidades: actor.employee?.capacidades || {} };
  if (body.action === "autorizar") {
    const rules = {
      imprimir: (a) => capOk(a, "imprimir_facturas"),
      cobrar: (a) => capOk(a, "registrar_cobros"),
      precios: (a) => capOk(a, "definir_precios"),
      gestionar: (a) => a.profile === "gerencia",
    };
    const permiso = rules[body.permission];
    if (!permiso || !permiso(actor)) fail();
    return { ok: true };
  }
  const { entity, operation, id } = body;
  if (!Object.hasOwn(SCHEMA_FIELDS, entity)) fail();
  if (!["list","filter","get","create","update","delete"].includes(operation)) fail();
  const read = ["list","filter","get"].includes(operation);
  const fueraDeLista = actor.profile !== "gerencia" && !READ[actor.profile]?.includes(entity);
  const porCapacidad = actor.profile === "admin" && !!READ_CAP[entity] && capOk(actor, READ_CAP[entity]);
  if (fueraDeLista && !porCapacidad) fail();
  const scope = await makeScope(db, actor);
  if (read) {
    const fields = isTechnician(actor.profile) ? PUBLIC_FIELDS[entity] : [...META,...SCHEMA_FIELDS[entity]];
    const query = operation === "get" ? { id } : (body.query || {});
    validateQuery(query, fields || []);
    const sort = body.sort || "-created_date";
    const field = sort.replace(/^-/, "");
    if (!fields?.includes(field)) fail("Orden no permitido.",400);
    const rows = (await allRecords(db[entity])).filter(r => inScope(entity,r,scope,actor) && matchesQuery(r,query));
    rows.sort((a,b) => { const x=a[field]??"", y=b[field]??""; return (x<y?-1:x>y?1:0)*(sort.startsWith("-")?-1:1); });
    if (operation === "get") { if (!rows[0]) fail("Registro no disponible.",404); return sanitize(entity,rows[0],actor); }
    const skip = Number.isInteger(body.skip) && body.skip >= 0 ? body.skip : 0;
    const limit = body.limit === undefined ? rows.length : Math.min(Math.max(Number(body.limit)||0,0),10000);
    return rows.slice(skip,skip+limit).map(r=>sanitize(entity,r,actor));
  }
  const original = body.data || {};
  if (typeof original !== "object" || Array.isArray(original)) fail("Datos inválidos.",400);
  const data = pick(original, SCHEMA_FIELDS[entity]);
  const old = operation === "create" ? null : await db[entity].get(id);
  if (operation !== "create" && !old) fail("Registro no disponible.",404);
  if (entity === "Factura" && operation === "create") {
    const expediente = await db.Expediente.get(data.expediente_id).catch(error => error.status === 404 ? null : Promise.reject(error));
    if (!expediente) fail("Expediente no disponible.",404);
    const validacionRecepcion = await validarRecepcionFactura(db, expediente, user, actor.profile, data.excepcion_recepcion_motivo);
    if (!validacionRecepcion.ok) fail(validacionRecepcion.error, validacionRecepcion.status);
    delete data.excepcion_recepcion_motivo;
    delete data.excepcion_recepcion_autorizada_por;
    delete data.excepcion_recepcion_fecha;
    Object.assign(data, validacionRecepcion.metadata);
    data.expediente_id = expediente.id;
    if (expediente.vehiculo_id) data.vehiculo_id = expediente.vehiculo_id;
    else delete data.vehiculo_id;
  }
  if (entity === "TrabajoExpediente" && operation === "delete" && actor.profile !== "gerencia" && old?.expediente_id) {
    const exp = await db.Expediente.get(old.expediente_id);
    if (exp?.factura_generada) fail("El expediente ya fue facturado. Los ajustes se hacen en la factura, no borrando trabajos.",400);
  }
  enforceWrite(actor,entity,operation,data,old,scope);
  if (entity === "Empleado") {
    if (operation === "delete") fail("Desactiva al empleado para conservar su historial.",400);
    if (actor.profile !== "gerencia" && operation === "create" && data.capacidades !== undefined) delete data.capacidades;
    const next = { ...old, ...data };
    next.email = normalize(next.email);
    // Fichas antiguas sin perfil definido: se guardan como "sin acceso" en lugar de rechazar el cambio.
    if (!next.perfil_acceso) next.perfil_acceso = "sin_acceso";
    if (!next.nombre_completo?.trim() || !PROFILES.includes(next.perfil_acceso)) fail("Selecciona un perfil de acceso válido.",400);
    if (next.perfil_acceso !== "sin_acceso" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) fail("El perfil necesita un correo válido.",400);
    if (next.email && employees.some(e=> e.id!==id && normalize(e.email)===next.email)) fail("Ese correo ya está asociado a otro empleado.",409);
    if (OWNERS.includes(next.email)) fail("La cuenta de gerencia no se asigna como empleado.",400);
    data.email = next.email;
  }
  if (data.tecnico_id) {
    const assigned = employees.find(e => e.id === data.tecnico_id);
    const perfilTaller = ["tecnico", "pintura", "admin", "jefe_taller"].includes(assigned?.perfil_acceso);
    // Asignar un trabajo no concede acceso a la app: también admite técnicos activos sin cuenta o perfil.
    const asignable = entity === "TrabajoExpediente"
      ? assigned && assigned.activo !== false && (["Técnico", "Pintura"].includes(assigned.tipo) || perfilTaller)
      : assigned && assigned.activo === true && perfilTaller;
    if (!asignable) fail("Selecciona un empleado activo habilitado para realizar este trabajo.",400);
    if (entity === "TrabajoExpediente") data.tecnico_nombre = assigned.nombre_completo;
  }
  if (entity === "TrabajoExpediente" && data.estado && actor.profile !== "gerencia") {
    if (data.estado === "En Proceso" && !old?.fecha_inicio) data.fecha_inicio = new Date().toISOString();
    if (data.estado === "Completado") data.fecha_fin = new Date().toISOString();
  }
  if (isTechnician(actor.profile) && ["Inspeccion","Diagnostico"].includes(entity)) {
    const exp = await db.Expediente.get(old?.expediente_id || data.expediente_id);
    data.expediente_id = exp.id; data.vehiculo_id = exp.vehiculo_id;
    data.fecha = new Date().toISOString();
    if (entity === "Inspeccion") { data.cliente_id = exp.cliente_id; data.realizada_por = actor.employee.nombre_completo; delete data.firma_ingreso; }
    else { data.tecnico_id = actor.employee.id; data.tecnico_nombre = actor.employee.nombre_completo; }
  }
  if (entity === "Factura" && actor.profile === "admin") {
    const total = Number(data.total ?? old?.total);
    if (!Number.isFinite(total) || total<0) fail("Total inválido.",400);
    data.saldo_pendiente = total - (old?.monto_pagado || 0);
    if (operation === "create") { data.monto_pagado=0; data.estado_pago="Pendiente"; }
  }
  if (entity === "Expediente" && actor.profile === "admin" && Object.hasOwn(data,"saldo_pendiente")) {
    data.saldo_pendiente = Number(data.total_cobrado ?? old?.total_cobrado ?? 0) - Number(old?.total_pagado || 0);
  }
  if (entity === "Pago") {
    if (!(Number(data.monto)>0) || !data.factura_id) fail("Pago inválido.",400);
    await db.Factura.get(data.factura_id);
    data.recibido_por = user.email;
  }
  if (entity === "Factura" && operation === "create") {
    const existentes = await allRecords(db.Factura);
    const activa = existentes.find(f => f.expediente_id && f.expediente_id === data.expediente_id && f.estado_pago !== "Cerrada");
    if (activa) fail(`Este expediente ya tiene la factura #${activa.numero_factura || activa.id.slice(0, 8)}.`, 409);
    // El número lo asigna el servidor: así ningún navegador puede repetirlo.
    const usados = new Set(existentes.map(f => String(f.numero_factura || "").trim()));
    let numero = existentes.reduce((max, f) => {
      const m = String(f.numero_factura || "").match(/(\d+)/);
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0) + 1;
    while (usados.has(String(numero))) numero += 1;
    data.numero_factura = String(numero);
  }
  if (operation === "delete") return await db[entity].delete(id);
  const saved = operation === "create" ? await db[entity].create(data) : await db[entity].update(id,data);
  return sanitize(entity,saved,actor);
}

export default async function(req) {
  try {
    const sdk = createClientFromRequest(req);
    const user = await sdk.auth.me().catch(error => error.status === 401 ? null : Promise.reject(error));
    if (!user) return Response.json({ error: "Inicia sesión." }, { status: 401 });
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "Datos inválidos." }, { status: 400 });
    const result = await handleTaller(sdk.asServiceRole.entities, user, body);
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: error.status ? error.message : "No se pudo completar la operación." }, { status: error.status || 500 });
  }
}