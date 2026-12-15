import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const CATEGORIAS_GASTO = ["Repuestos", "Gasto de Taller", "Servicio del Local", "Suministros y Limpieza", "Otro"];
const METODOS = ["Efectivo", "Transferencia", "Tarjeta Débito", "Tarjeta Crédito", "Cheque"];
const ORIGENES_FONDOS = ["Efectivo cobrado en caja", "Caja chica", "Cuenta bancaria", "Tarjeta", "Cheque", "Otro"];
const NINGUNO = "__ninguno__";
const EMPTY_INITIAL = {};

const aFecha = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
const redondear = (n) => Math.round((Number(n) || 0) * 100) / 100;
const sumarDias = (fecha, dias) => {
  const d = new Date(fecha + "T00:00:00");
  d.setDate(d.getDate() + dias);
  return aFecha(d);
};
const lunesDeSemana = (fecha) => {
  const d = new Date(fecha + "T00:00:00");
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return aFecha(d);
};
const vacio = (initial = {}) => {
  const hoy = aFecha(new Date());
  return {
    categoria: initial.categoria || (initial.trabajo_id ? "Repuestos" : "Gasto de Taller"),
    concepto: initial.concepto || "",
    proveedor_id: initial.proveedor_id || "",
    proveedor: initial.proveedor || "",
    monto: initial.monto ?? "",
    iva_monto: initial.iva_monto ?? 0,
    otros_cargos_monto: initial.otros_cargos_monto ?? 0,
    descuento_monto: initial.descuento_monto ?? 0,
    forma_pago: initial.forma_pago || "",
    metodo_pago: initial.metodo_pago || "Efectivo",
    origen_fondos: initial.origen_fondos || "Efectivo cobrado en caja",
    semana_caja_inicio: initial.semana_caja_inicio || lunesDeSemana(hoy),
    fecha_pago: initial.fecha_pago || initial.fecha_compra || hoy,
    fecha_vencimiento: initial.fecha_vencimiento || sumarDias(initial.fecha_compra || hoy, 30),
    numero_factura: initial.numero_factura || "",
    fecha_compra: initial.fecha_compra || hoy,
    cliente_id: initial.cliente_id || "",
    vehiculo_id: initial.vehiculo_id || "",
    expediente_id: initial.expediente_id || "",
    trabajo_id: initial.trabajo_id || "",
    detalles_repuestos: Array.isArray(initial.detalles_repuestos) ? initial.detalles_repuestos : (initial.trabajo_id ? [{ trabajo_id: initial.trabajo_id, descripcion: initial.concepto || "", cantidad: 1, costo_total: initial.monto ?? "" }] : []),
    notas: initial.notas || "",
    comprobante_url: initial.comprobante_url || "",
  };
};

export default function GastoForm({ open, onClose, gasto, onSaved, initialData = EMPTY_INITIAL }) {
  const editando = !!gasto;
  const [form, setForm] = useState(vacio());
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [archivo, setArchivo] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [vehiculos, setVehiculos] = useState([]);
  const [expedientes, setExpedientes] = useState([]);
  const [trabajos, setTrabajos] = useState([]);
  const [trabajoParaAgregar, setTrabajoParaAgregar] = useState("");
  const [proveedores, setProveedores] = useState([]);

  useEffect(() => {
    if (!open) return;
    setArchivo(null);
    setTrabajoParaAgregar("");
    setBusquedaCliente("");
    setForm(vacio(gasto || initialData));
    Promise.all([
      base44.entities.Cliente.list("nombre_completo", 500),
      base44.entities.Proveedor.filter({ activo: true }, "nombre", 500),
    ]).then(([cs, ps]) => {
      const listaClientes = Array.isArray(cs) ? cs : cs.items || [];
      setClientes(listaClientes);
      const clienteInicialId = (gasto || initialData).cliente_id;
      setBusquedaCliente(listaClientes.find((c) => c.id === clienteInicialId)?.nombre_completo || "");
      setProveedores(Array.isArray(ps) ? ps : ps.items || []);
    });
  }, [open, gasto, initialData]);

  useEffect(() => {
    if (!form.cliente_id) { setVehiculos([]); return; }
    base44.entities.Vehiculo.filter({ cliente_id: form.cliente_id }, "-created_date", 500)
      .then((rows) => setVehiculos(Array.isArray(rows) ? rows : rows.items || []));
  }, [form.cliente_id]);

  useEffect(() => {
    if (!form.vehiculo_id) { setExpedientes([]); return; }
    base44.entities.Expediente.filter({ cliente_id: form.cliente_id, vehiculo_id: form.vehiculo_id }, "-created_date", 500)
      .then((rows) => setExpedientes(Array.isArray(rows) ? rows : rows.items || []));
  }, [form.cliente_id, form.vehiculo_id]);

  useEffect(() => {
    if (!form.expediente_id) { setTrabajos([]); return; }
    base44.entities.TrabajoExpediente.filter({ expediente_id: form.expediente_id }, "-created_date", 500)
      .then((rows) => setTrabajos((Array.isArray(rows) ? rows : rows.items || []).filter((r) => r.tipo === "Repuesto")));
  }, [form.expediente_id]);

  const totalPagado = useMemo(
    () => (Array.isArray(gasto?.pagos) ? gasto.pagos : []).reduce((s, p) => s + (Number(p.monto) || 0), 0),
    [gasto]
  );
  const set = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));
  const subtotalRepuestos = redondear(form.detalles_repuestos?.reduce((s, d) => s + (Number(d.costo_total) || 0), 0) || 0);
  const totalFactura = redondear(subtotalRepuestos + (Number(form.iva_monto) || 0) + (Number(form.otros_cargos_monto) || 0) - (Number(form.descuento_monto) || 0));
  const actualizarDetalle = (trabajoId, campo, valor) => setForm((f) => ({
    ...f,
    detalles_repuestos: f.detalles_repuestos.map((d) => d.trabajo_id === trabajoId ? { ...d, [campo]: valor } : d),
  }));
  const agregarRepuesto = () => {
    const trabajo = trabajos.find((t) => t.id === trabajoParaAgregar);
    if (!trabajo || form.detalles_repuestos.some((d) => d.trabajo_id === trabajo.id)) return;
    setForm((f) => ({ ...f, detalles_repuestos: [...f.detalles_repuestos, { trabajo_id: trabajo.id, descripcion: trabajo.descripcion, cantidad: Number(trabajo.cantidad) || 1, costo_total: "" }] }));
    setTrabajoParaAgregar("");
  };
  const quitarRepuesto = (trabajoId) => setForm((f) => ({ ...f, detalles_repuestos: f.detalles_repuestos.filter((d) => d.trabajo_id !== trabajoId) }));
  const cambiarCliente = (id) => setForm((f) => ({ ...f, cliente_id: id === NINGUNO ? "" : id, vehiculo_id: "", expediente_id: "", trabajo_id: "", detalles_repuestos: [] }));
  const seleccionarCliente = (cliente) => {
    setForm((f) => ({ ...f, cliente_id: cliente.id, vehiculo_id: "", expediente_id: "", trabajo_id: "", detalles_repuestos: [] }));
    setBusquedaCliente(cliente.nombre_completo);
  };
  const cambiarVehiculo = (id) => setForm((f) => ({ ...f, vehiculo_id: id === NINGUNO ? "" : id, expediente_id: "", trabajo_id: "", detalles_repuestos: [] }));
  const cambiarExpediente = (id) => setForm((f) => ({ ...f, expediente_id: id === NINGUNO ? "" : id, trabajo_id: "", detalles_repuestos: [] }));
  const cambiarFechaCompra = (valor) => setForm((f) => ({
    ...f,
    fecha_compra: valor,
    fecha_vencimiento: f.forma_pago === "Crédito" ? sumarDias(valor, 30) : f.fecha_vencimiento,
    fecha_pago: f.forma_pago === "Contado" ? valor : f.fecha_pago,
    semana_caja_inicio: lunesDeSemana(f.forma_pago === "Contado" ? valor : f.semana_caja_inicio),
  }));

  const erroresValidacion = () => {
    const errores = [];
    const monto = form.categoria === "Repuestos" ? totalFactura : Number(form.monto);
    if (!form.concepto.trim()) errores.push("Concepto de factura");
    if (!Number.isFinite(monto) || monto <= 0) errores.push(form.categoria === "Repuestos" ? "costo total mayor que $0" : "monto mayor que $0");
    if (!form.fecha_compra) errores.push("fecha de compra");
    if (!form.forma_pago) errores.push("forma de compra");
    if (form.categoria === "Repuestos") {
      if (Number(form.iva_monto) < 0 || Number(form.otros_cargos_monto) < 0 || Number(form.descuento_monto) < 0) errores.push("IVA, cargos y descuento no pueden ser negativos");
      if (Number(form.descuento_monto) > subtotalRepuestos + Number(form.otros_cargos_monto || 0)) errores.push("descuento dentro del subtotal y cargos");
      if (!form.proveedor_id) errores.push("proveedor");
      if (!form.cliente_id) errores.push("cliente");
      if (!form.vehiculo_id) errores.push("vehículo");
      if (!form.expediente_id) errores.push("expediente");
      if (!form.detalles_repuestos?.length) errores.push("agregar al menos un repuesto del trabajo");
      else if (form.detalles_repuestos.some((d) => !d.trabajo_id || !Number(d.cantidad) || Number(d.cantidad) <= 0 || !Number(d.costo_total) || Number(d.costo_total) <= 0)) errores.push("cantidad y costo mayores que $0 en cada repuesto");
    }
    if (form.forma_pago === "Contado" && (!form.fecha_pago || !form.metodo_pago || !form.origen_fondos)) errores.push("fecha, medio y origen del pago de contado");
    if (form.forma_pago === "Crédito" && !form.fecha_vencimiento) errores.push("fecha de vencimiento del crédito");
    if (form.metodo_pago === "Efectivo" && form.origen_fondos === "Efectivo cobrado en caja" && !form.semana_caja_inicio) errores.push("semana de caja que aportó el efectivo");
    return errores;
  };
  const validar = () => erroresValidacion().length === 0;

  const guardar = async () => {
    if (!validar()) return;
    setGuardando(true);
    try {
      let comprobante_url = gasto?.comprobante_url || form.comprobante_url || "";
      if (archivo) {
        setSubiendo(true);
        const result = await base44.integrations.Core.UploadPrivateFile({ file: archivo });
        comprobante_url = result.file_uri || "";
        setSubiendo(false);
      }
      const monto = Math.round((form.categoria === "Repuestos" ? totalFactura : Number(form.monto)) * 100) / 100;
      let pagos = Array.isArray(gasto?.pagos) ? [...gasto.pagos] : [];
      if (!editando && form.forma_pago === "Contado") {
        pagos = [{
          fecha_pago: form.fecha_pago,
          monto,
          metodo_pago: form.metodo_pago,
          origen_fondos: form.origen_fondos,
          semana_caja_inicio: form.metodo_pago === "Efectivo" && form.origen_fondos === "Efectivo cobrado en caja" ? form.semana_caja_inicio : "",
          referencia: "Compra de contado",
        }];
      }
      const monto_pagado = editando ? totalPagado : (form.forma_pago === "Contado" ? monto : 0);
      if (editando && totalPagado > monto) {
        alert("El total de la factura no puede quedar por debajo de lo que ya se ha pagado.");
        return;
      }
      const saldo_pendiente = Math.max(0, Math.round((monto - monto_pagado) * 100) / 100);
      const estado_pago = saldo_pendiente === 0 ? "Pagada" : monto_pagado > 0 ? "Parcial" : "Pendiente";
      const proveedor = proveedores.find((p) => p.id === form.proveedor_id);
      const data = {
        categoria: form.categoria,
        concepto: form.concepto.trim(),
        proveedor_id: form.proveedor_id || "",
        proveedor: proveedor?.nombre || form.proveedor.trim(),
        monto,
        forma_pago: form.forma_pago,
        metodo_pago: form.forma_pago === "Contado" ? form.metodo_pago : (pagos.at(-1)?.metodo_pago || ""),
        numero_factura: form.numero_factura.trim(),
        comprobante_url,
        fecha_compra: form.fecha_compra,
        fecha_vencimiento: form.forma_pago === "Crédito" ? form.fecha_vencimiento : "",
        cliente_id: form.cliente_id || "",
        vehiculo_id: form.vehiculo_id || "",
        expediente_id: form.expediente_id || "",
        trabajo_id: form.categoria === "Repuestos" && form.detalles_repuestos.length === 1 ? form.detalles_repuestos[0].trabajo_id : "",
        detalles_repuestos: form.categoria === "Repuestos" ? form.detalles_repuestos.map((d) => ({ ...d, cantidad: Number(d.cantidad), costo_total: Math.round(Number(d.costo_total) * 100) / 100 })) : [],
        iva_monto: form.categoria === "Repuestos" ? redondear(Number(form.iva_monto) || 0) : 0,
        otros_cargos_monto: form.categoria === "Repuestos" ? redondear(Number(form.otros_cargos_monto) || 0) : 0,
        descuento_monto: form.categoria === "Repuestos" ? redondear(Number(form.descuento_monto) || 0) : 0,
        notas: form.notas.trim(),
        pagos,
        monto_pagado,
        saldo_pendiente,
        estado_pago,
      };
      if (editando) await base44.entities.Gasto.update(gasto.id, data);
      else await base44.entities.Gasto.create(data);
      onSaved?.();
      onClose();
    } finally {
      setSubiendo(false);
      setGuardando(false);
    }
  };

  const selectedProveedor = proveedores.find((p) => p.id === form.proveedor_id);
  const clientesFiltrados = busquedaCliente.trim()
    ? clientes.filter((c) => (c.nombre_completo || "").toLocaleLowerCase("es").includes(busquedaCliente.trim().toLocaleLowerCase("es")))
    : [];
  const esCompraRepuesto = form.categoria === "Repuestos";
  const disabledCliente = !!initialData.cliente_id && !editando;
  const opcionExpediente = (e) => {
    const fecha = e.fecha_ingreso || e.created_date || "";
    const stamp = fecha ? new Date(fecha).toLocaleDateString("es-SV") : "Sin fecha";
    return (e.numero_expediente || "Expediente") + " · " + stamp;
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{editando ? "Editar gasto" : esCompraRepuesto ? "Registrar compra de repuesto" : "Nuevo gasto"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Categoría</Label>
              <Select value={form.categoria} onValueChange={(v) => set("categoria", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIAS_GASTO.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Fecha de compra / factura *</Label>
              <Input type="date" value={form.fecha_compra} onChange={(e) => cambiarFechaCompra(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Proveedor{esCompraRepuesto ? " *" : ""}</Label>
              <Select value={form.proveedor_id || NINGUNO} onValueChange={(v) => set("proveedor_id", v === NINGUNO ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Seleccionar proveedor" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NINGUNO}>Sin proveedor</SelectItem>
                  {proveedores.map((p) => <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
              {selectedProveedor?.terminos_pago && <p className="text-xs text-gray-500">Términos habituales: {selectedProveedor.terminos_pago}</p>}
            </div>
            <div className="space-y-1">
              <Label>N.º de factura / recibo del proveedor</Label>
              <Input value={form.numero_factura} onChange={(e) => set("numero_factura", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Concepto de factura *</Label>
              <Input value={form.concepto} onChange={(e) => set("concepto", e.target.value)} placeholder={esCompraRepuesto ? "Ej.: Repuestos para el expediente" : "Descripción del gasto"} />
            </div>
            {!esCompraRepuesto && <div className="space-y-1">
              <Label>Monto de compra ($) *</Label>
              <Input type="number" min="0.01" step="0.01" value={form.monto} onChange={(e) => set("monto", e.target.value)} />
            </div>}
          </div>
          <div className="space-y-2">
            <Label>Factura o comprobante del proveedor</Label>
            <Input type="file" accept="application/pdf,image/*" onChange={(e) => setArchivo(e.target.files?.[0] || null)} />
            {form.comprobante_url && !archivo && <p className="text-xs text-gray-500">Ya hay un comprobante privado adjunto.</p>}
            {archivo && <p className="text-xs text-gray-500">Archivo seleccionado: {archivo.name}</p>}
          </div>

          {esCompraRepuesto && (
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 space-y-3">
              <p className="text-sm font-semibold text-blue-900">Vincular con el trabajo del cliente</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Cliente *</Label>
                  <Input
                    value={busquedaCliente}
                    disabled={disabledCliente}
                    onChange={(e) => {
                      setBusquedaCliente(e.target.value);
                      if (form.cliente_id) cambiarCliente(NINGUNO);
                    }}
                    placeholder="Escribe el nombre para buscar"
                    autoComplete="off"
                  />
                  {!disabledCliente && !form.cliente_id && busquedaCliente.trim() && (
                    <div className="max-h-48 overflow-y-auto rounded-md border bg-white shadow-sm" role="listbox" aria-label="Resultados de clientes">
                      {clientesFiltrados.length ? clientesFiltrados.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          role="option"
                          aria-selected="false"
                          onClick={() => seleccionarCliente(c)}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 focus:bg-gray-100 focus:outline-none"
                        >
                          {c.nombre_completo}
                        </button>
                      )) : <p className="px-3 py-2 text-sm text-gray-500">No se encontraron clientes.</p>}
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <Label>Vehículo *</Label>
                  <Select value={form.vehiculo_id || NINGUNO} disabled={!form.cliente_id || disabledCliente} onValueChange={cambiarVehiculo}>
                    <SelectTrigger><SelectValue placeholder="Seleccionar vehículo" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NINGUNO}>Seleccionar vehículo</SelectItem>
                      {vehiculos.map((v) => <SelectItem key={v.id} value={v.id}>{[v.placa, v.marca, v.modelo].filter(Boolean).join(" · ")}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Expediente * <span className="font-normal text-gray-500">(más reciente primero)</span></Label>
                  <Select value={form.expediente_id || NINGUNO} disabled={!form.vehiculo_id || disabledCliente} onValueChange={cambiarExpediente}>
                    <SelectTrigger><SelectValue placeholder="Seleccionar expediente" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NINGUNO}>Seleccionar expediente</SelectItem>
                      {expedientes.map((e) => <SelectItem key={e.id} value={e.id}>{opcionExpediente(e)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label>Repuestos incluidos en esta factura *</Label>
                  <div className="flex gap-2">
                    <Select value={trabajoParaAgregar || NINGUNO} disabled={!form.expediente_id} onValueChange={(v) => setTrabajoParaAgregar(v === NINGUNO ? "" : v)}>
                      <SelectTrigger><SelectValue placeholder="Seleccionar repuesto del trabajo" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NINGUNO}>Seleccionar repuesto</SelectItem>
                        {trabajos.filter((t) => !form.detalles_repuestos.some((d) => d.trabajo_id === t.id)).map((t) => <SelectItem key={t.id} value={t.id}>{t.descripcion + " · " + t.cantidad + " × $" + Number(t.precio_unitario || 0).toFixed(2)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button type="button" variant="outline" disabled={!trabajoParaAgregar} onClick={agregarRepuesto}>Agregar</Button>
                  </div>
                  <div className="space-y-2">
                    {form.detalles_repuestos.map((d) => (
                      <div key={d.trabajo_id} className="grid grid-cols-1 gap-2 rounded-lg border bg-white p-3 sm:grid-cols-[1fr_100px_140px_auto] sm:items-end">
                        <div><p className="text-sm font-medium">{d.descripcion || trabajos.find((t) => t.id === d.trabajo_id)?.descripcion || "Repuesto"}</p><p className="text-xs text-gray-500">Subtotal de esta línea antes de IVA</p></div>
                        <div className="space-y-1"><Label>Cantidad</Label><Input type="number" min="1" step="1" value={d.cantidad} onChange={(e) => actualizarDetalle(d.trabajo_id, "cantidad", e.target.value)} /></div>
                        <div className="space-y-1"><Label>Costo total ($)</Label><Input type="number" min="0.01" step="0.01" value={d.costo_total} onChange={(e) => actualizarDetalle(d.trabajo_id, "costo_total", e.target.value)} /></div>
                        <Button type="button" variant="ghost" size="sm" onClick={() => quitarRepuesto(d.trabajo_id)}>Quitar</Button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Forma de compra *</Label>
              <Select value={form.forma_pago || NINGUNO} onValueChange={(v) => {
                const forma_pago = v === NINGUNO ? "" : v;
                setForm((f) => ({
                  ...f, forma_pago,
                  fecha_vencimiento: forma_pago === "Crédito" ? (f.fecha_vencimiento || sumarDias(f.fecha_compra, 30)) : f.fecha_vencimiento,
                  fecha_pago: forma_pago === "Contado" ? f.fecha_compra : f.fecha_pago,
                }));
              }}>
                <SelectTrigger><SelectValue placeholder="Seleccionar contado o crédito" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NINGUNO}>Seleccionar forma</SelectItem>
                  <SelectItem value="Contado">Contado</SelectItem>
                  <SelectItem value="Crédito">Crédito del proveedor</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {esCompraRepuesto ? (
              <div className="space-y-2 sm:col-span-2 rounded-lg border bg-gray-50 p-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1"><Label>IVA de la factura ($)</Label><Input type="number" min="0" step="0.01" value={form.iva_monto} onChange={(e) => set("iva_monto", e.target.value)} /></div>
                  <div className="space-y-1"><Label>Flete y otros cargos ($)</Label><Input type="number" min="0" step="0.01" value={form.otros_cargos_monto} onChange={(e) => set("otros_cargos_monto", e.target.value)} /></div>
                  <div className="space-y-1"><Label>Descuento ($)</Label><Input type="number" min="0" step="0.01" value={form.descuento_monto} onChange={(e) => set("descuento_monto", e.target.value)} /></div>
                </div>
                <div className="flex justify-between border-t pt-2 text-sm"><span>Subtotal de repuestos</span><strong>${subtotalRepuestos.toFixed(2)}</strong></div>
                <div className="flex justify-between text-base"><span className="font-semibold">Total de la factura</span><strong>${totalFactura.toFixed(2)}</strong></div>
                <p className="text-xs text-gray-500">El total pagado o pendiente incluye IVA y otros cargos. El margen asigna flete y descuentos a los repuestos en proporción a su subtotal; el IVA queda separado para revisión contable.</p>
              </div>
            ) : (
              <div className="space-y-1"><Label>Monto total del gasto ($)</Label><p className="rounded-md border bg-gray-50 px-3 py-2 text-sm font-semibold">{"$" + Number(form.monto || 0).toFixed(2)}</p></div>
            )}
          </div>

          {form.forma_pago === "Contado" && (
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 space-y-3">
              <p className="text-sm font-semibold text-emerald-900">Pago realizado</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Fecha de pago *</Label>
                  <Input type="date" value={form.fecha_pago} onChange={(e) => set("fecha_pago", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Medio de pago *</Label>
                  <Select value={form.metodo_pago} onValueChange={(v) => set("metodo_pago", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{METODOS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Origen del dinero *</Label>
                  <Select value={form.origen_fondos} onValueChange={(v) => set("origen_fondos", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{ORIGENES_FONDOS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                {form.metodo_pago === "Efectivo" && form.origen_fondos === "Efectivo cobrado en caja" && (
                  <div className="space-y-1">
                    <Label>Semana de cobros que aportó el efectivo *</Label>
                    <Input type="date" value={form.semana_caja_inicio} onChange={(e) => set("semana_caja_inicio", lunesDeSemana(e.target.value))} />
                    <p className="text-xs text-gray-500">Elige el lunes de esa semana; se guarda como referencia para el cuadre.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {form.forma_pago === "Crédito" && (
            <div className="rounded-xl border border-amber-100 bg-amber-50 p-3 space-y-2">
              <Label>Fecha de vencimiento *</Label>
              <Input type="date" value={form.fecha_vencimiento} onChange={(e) => set("fecha_vencimiento", e.target.value)} />
              <p className="text-xs text-gray-600">Se propone 30 días después de la compra; puedes ajustarla al plazo acordado.</p>
            </div>
          )}
          <div className="space-y-1">
            <Label>Notas</Label>
            <Textarea rows={2} value={form.notas} onChange={(e) => set("notas", e.target.value)} />
          </div>
          {!validar() && (
            <p className="text-xs text-amber-700" role="status">
              Para habilitar el guardado, completa: {erroresValidacion().join("; ")}.
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={onClose} disabled={guardando}>Cancelar</Button>
            <Button onClick={guardar} disabled={!validar() || guardando}>
              {subiendo ? "Subiendo comprobante…" : guardando ? "Guardando…" : "Guardar gasto"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}