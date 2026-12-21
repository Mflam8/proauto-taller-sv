import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2, CheckCircle, Clock, Wrench, ShieldCheck, Camera, Loader2, Receipt } from "lucide-react";
import GastoForm from "@/components/gastos/GastoForm";
import FacturaProveedorTrabajo from "@/components/trabajos/FacturaProveedorTrabajo";
import FotoRecepcion from "@/components/inspeccion/FotoRecepcion";
import { puedeDefinirCostos, esTecnico } from "@/lib/permissions";

const TIPOS = ["Mano de Obra", "Mano de Obra Pintura", "Repuesto", "Insumo", "Diagnóstico", "Otro"];
const lineasGastoRepuesto = (g) => Array.isArray(g?.detalles_repuestos) && g.detalles_repuestos.length
  ? g.detalles_repuestos
  : (g?.trabajo_id ? [{ trabajo_id: g.trabajo_id, costo_total: g.monto, descripcion: g.concepto, cantidad: 1 }] : []);
const gastoParaTrabajo = (gastos, trabajoId) => gastos.find((g) => lineasGastoRepuesto(g).some((d) => d.trabajo_id === trabajoId)) || null;
const costoTrabajoEnGasto = (gasto, trabajoId) => lineasGastoRepuesto(gasto).filter((d) => d.trabajo_id === trabajoId).reduce((s, d) => s + (Number(d.costo_total) || 0), 0);

const estadoColor = {
  "Pendiente": "bg-yellow-100 text-yellow-800",
  "En Proceso": "bg-blue-100 text-blue-800",
  "Completado": "bg-green-100 text-green-800",
};

const emptyTrabajo = {
  descripcion: "", tipo: "Mano de Obra", cantidad: 1,
  precio_unitario: 0, subtotal: 0, estado: "Pendiente",
  aprobado_cliente: false, tecnico_nombre: "", notas: "",
  catalogo_precio_id: "", precio_sugerido: 0, origen_precio: "Manual"
};

export default function TrabajosTab({ expediente, empleados, onTotalesChange }) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyTrabajo);
  const [saving, setSaving] = useState(false);
  const [subiendoEvidencia, setSubiendoEvidencia] = useState(null);
  const [busquedaCatalogo, setBusquedaCatalogo] = useState("");
  const [trabajoEnRevision, setTrabajoEnRevision] = useState(null);
  const [ajuste, setAjuste] = useState({ precio_aprobado: "", motivo: "", aprobado_por_nombre: "" });
  const [compraAbierta, setCompraAbierta] = useState(false);
  const [gastoCompra, setGastoCompra] = useState(null);
  const [compraInicial, setCompraInicial] = useState({});

  const { data: trabajos = [], refetch } = useQuery({
    queryKey: ["trabajos", expediente.id],
    queryFn: () => base44.entities.TrabajoExpediente.filter({ expediente_id: expediente.id }),
    enabled: !!expediente.id,
  });

  const { data: catalogo = [] } = useQuery({
    queryKey: ["catalogo-precios-activos"],
    queryFn: () => base44.entities.CatalogoPrecio.filter({ activo: true }),
  });

  const { data: usuario } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const esSupervisor = puedeDefinirCostos(usuario);
  const vistaTecnico = esTecnico(usuario);
  const puedeVerGastos = usuario?.role === "admin";
  const { data: gastosRepuestos = [], refetch: refetchGastos } = useQuery({
    queryKey: ["gastos-repuestos-expediente", expediente.id],
    queryFn: () => base44.entities.Gasto.filter({ expediente_id: expediente.id }, "-fecha_compra", 500),
    enabled: !!expediente.id && puedeVerGastos,
  });

  const tecnicos = empleados.filter(e => ["Técnico", "Pintura"].includes(e.tipo) && e.activo !== false);

  const coincidenciasCatalogo = useMemo(() => {
    const q = busquedaCatalogo.trim().toLowerCase();
    if (q.length < 2) return [];
    return catalogo.filter(item =>
      `${item.codigo_catalogo} ${item.descripcion} ${item.rubro}`.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [catalogo, busquedaCatalogo]);

  const calcSubtotal = (f) => (parseFloat(f.cantidad) || 0) * (parseFloat(f.precio_unitario) || 0);

  const handleChange = (field, value) => {
    const updated = { ...form, [field]: value };
    updated.subtotal = calcSubtotal(updated);
    setForm(updated);
  };

  const seleccionarCatalogo = (item) => {
    const precio = item.precio_verificado ?? item.precio_base ?? 0;
    const tipo = item.rubro?.includes("PINTURA") ? "Mano de Obra Pintura"
      : item.rubro?.includes("REPUEST") ? "Repuesto"
      : item.rubro?.includes("LUBRIC") || item.rubro?.includes("MATERIAL") ? "Insumo"
      : "Mano de Obra";
    const updated = {
      ...form,
      descripcion: item.descripcion,
      tipo,
      catalogo_precio_id: item.id,
      precio_sugerido: precio,
      precio_unitario: precio,
      origen_precio: "Catálogo",
    };
    updated.subtotal = calcSubtotal(updated);
    setForm(updated);
    setBusquedaCatalogo("");
  };

  const abrirRevision = (trabajo) => {
    const sugerido = trabajo.precio_sugerido ?? trabajo.precio_unitario ?? 0;
    setTrabajoEnRevision(trabajo);
    setAjuste({
      precio_aprobado: String(trabajo.precio_unitario ?? sugerido),
      motivo: "",
      aprobado_por_nombre: "",
    });
  };

  const guardarRevision = async () => {
    if (!trabajoEnRevision || !ajuste.aprobado_por_nombre) return;
    const precioSugerido = trabajoEnRevision.precio_sugerido ?? trabajoEnRevision.precio_unitario ?? 0;
    const precioAprobado = Number(ajuste.precio_aprobado);
    if (!Number.isFinite(precioAprobado) || precioAprobado < 0) return;
    if (precioAprobado !== precioSugerido && !ajuste.motivo.trim()) {
      alert("Indica el motivo del cambio de precio.");
      return;
    }

    setSaving(true);
    try {
      const subtotal = (Number(trabajoEnRevision.cantidad) || 0) * precioAprobado;
      await base44.entities.AjustePrecioTrabajo.create({
        trabajo_id: trabajoEnRevision.id,
        expediente_id: expediente.id,
        catalogo_precio_id: trabajoEnRevision.catalogo_precio_id || "",
        precio_sugerido: precioSugerido,
        precio_aprobado: precioAprobado,
        motivo: ajuste.motivo.trim() || "Precio sugerido aprobado",
        aprobado_por_nombre: ajuste.aprobado_por_nombre,
        fecha: new Date().toISOString(),
      });
      await base44.entities.TrabajoExpediente.update(trabajoEnRevision.id, {
        precio_unitario: precioAprobado,
        subtotal,
        precio_ajustado_por: ajuste.aprobado_por_nombre,
        motivo_ajuste_precio: ajuste.motivo.trim() || "Precio sugerido aprobado",
        fecha_ajuste_precio: new Date().toISOString(),
      });
      const total = trabajos.reduce((s, trabajo) =>
        s + (trabajo.id === trabajoEnRevision.id ? subtotal : (Number(trabajo.subtotal) || 0)), 0);
      await base44.entities.Expediente.update(expediente.id, {
        total_cobrado: total,
        saldo_pendiente: total - (expediente.total_pagado || 0),
      });
      qc.invalidateQueries(["trabajos", expediente.id]);
      qc.invalidateQueries(["expediente", expediente.id]);
      setTrabajoEnRevision(null);
      refetch();
    } catch (error) {
      alert("Error al revisar el precio: " + (error.message || error));
    } finally {
      setSaving(false);
    }
  };

  const mensajeError = (error) =>
    error?.response?.data?.error || error?.response?.data?.message || error?.message || String(error);

  const handleSave = async () => {
    if (!form.descripcion) return;
    const tecnicoSel = form.tecnico_nombre ? tecnicos.find(e => e.nombre_completo === form.tecnico_nombre) : null;
    if (form.tecnico_nombre && !tecnicoSel) {
      alert("Selecciona un técnico activo de la lista.");
      return;
    }
    setSaving(true);
    try {
      const data = {
        ...form,
        expediente_id: expediente.id,
        cantidad: Number(form.cantidad) || 1,
        precio_unitario: Number(form.precio_unitario) || 0,
        precio_sugerido: Number(form.precio_sugerido) || 0,
        subtotal: calcSubtotal(form),
      };
      if (tecnicoSel) {
        data.tecnico_id = tecnicoSel.id;
        data.tecnico_email = tecnicoSel.email || "";
      }
      const creado = await base44.entities.TrabajoExpediente.create(data);
      qc.invalidateQueries(["trabajos", expediente.id]);
      setForm(emptyTrabajo);
      setShowForm(false);

      // Actualizar totales en expediente (si falla, el trabajo ya quedó guardado)
      try {
        const total = [...trabajos, creado].reduce((s, t) => s + (Number(t.subtotal) || 0), 0);
        await base44.entities.Expediente.update(expediente.id, {
          total_cobrado: total,
          saldo_pendiente: total - (Number(expediente.total_pagado) || 0)
        });
        if (onTotalesChange) onTotalesChange();
      } catch (error) {
        alert("El trabajo quedó guardado, pero no se pudo actualizar el total del expediente: " + mensajeError(error));
      }
      qc.invalidateQueries(["expediente", expediente.id]);
    } catch (error) {
      alert("Error al guardar el trabajo: " + mensajeError(error));
    } finally {
      setSaving(false);
      refetch();
    }
  };

  const handleDelete = async (t) => {
    if (expediente.factura_generada) {
      alert("El expediente ya fue facturado; los ajustes se hacen en la factura.");
      return;
    }
    try {
      await base44.entities.TrabajoExpediente.delete(t.id);
      const remaining = trabajos.filter(w => w.id !== t.id);
      const total = remaining.reduce((s, w) => s + (Number(w.subtotal) || 0), 0);
      await base44.entities.Expediente.update(expediente.id, {
        total_cobrado: total,
        saldo_pendiente: total - (expediente.total_pagado || 0)
      });
      qc.invalidateQueries(["trabajos", expediente.id]);
      qc.invalidateQueries(["expediente", expediente.id]);
      refetch();
    } catch (error) {
      alert("Error al borrar el trabajo: " + (error.message || error));
    }
  };

  const handleEstado = async (t, estado) => {
    await base44.entities.TrabajoExpediente.update(t.id, { estado });
    refetch();
  };

  const abrirCompraProveedor = (trabajo) => {
    const existente = gastoParaTrabajo(gastosRepuestos, trabajo.id);
    setGastoCompra(existente);
    setCompraInicial({
      categoria: "Repuestos",
      concepto: trabajo.descripcion,
      monto: existente?.monto ?? "",
      proveedor_id: existente?.proveedor_id || "",
      fecha_compra: existente?.fecha_compra || "",
      cliente_id: expediente.cliente_id,
      vehiculo_id: expediente.vehiculo_id,
      expediente_id: expediente.id,
      trabajo_id: trabajo.id,
    });
    setCompraAbierta(true);
  };

  const agregarEvidencia = async (trabajo, event) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setSubiendoEvidencia(trabajo.id);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const evidencia = Array.isArray(trabajo.evidencia_urls) ? trabajo.evidencia_urls : [];
      await base44.entities.TrabajoExpediente.update(trabajo.id, { evidencia_urls: [...evidencia, file_uri] });
      await refetch();
    } catch (error) {
      alert("No se pudo guardar la foto final: " + mensajeError(error));
    } finally {
      setSubiendoEvidencia(null);
    }
  };

  const trabajosOrdenados = [...trabajos].sort((a, b) => {
    const fechaA = a.created_date ? new Date(a.created_date).getTime() : 0;
    const fechaB = b.created_date ? new Date(b.created_date).getTime() : 0;
    return fechaA - fechaB;
  });

  const total = trabajosOrdenados.reduce((s, t) => s + (t.subtotal || 0), 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-gray-800">Trabajos y Servicios</h3>
          <p className="text-xs text-gray-500">
            {trabajos.length} ítem(s)
            {!vistaTecnico && <> · Total: <span className="font-semibold text-gray-800">${total.toFixed(2)}</span></>}
          </p>
        </div>
        {esSupervisor && (
          <Button size="sm" onClick={() => setShowForm(!showForm)} className="bg-[#E31E24] hover:bg-[#B71C1C] gap-1 text-xs">
            <Plus className="w-3 h-3" /> Agregar
          </Button>
        )}
      </div>

      {showForm && (
        <div className="bg-gray-50 rounded-xl p-4 mb-4 space-y-3 border">
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-600 block">Buscar precio sugerido en catálogo</label>
            <Input
              placeholder="Ej: aceite, freno, pintura..."
              value={busquedaCatalogo}
              onChange={e => setBusquedaCatalogo(e.target.value)}
            />
            {coincidenciasCatalogo.length > 0 && (
              <div className="rounded-lg border bg-white divide-y max-h-48 overflow-y-auto">
                {coincidenciasCatalogo.map(item => {
                  const precio = item.precio_verificado ?? item.precio_base ?? 0;
                  return (
                    <button type="button" key={item.id} onClick={() => seleccionarCatalogo(item)}
                      className="w-full text-left px-3 py-2 hover:bg-red-50">
                      <span className="block text-xs font-medium text-gray-800">{item.descripcion}</span>
                      <span className="text-[11px] text-gray-500">{item.rubro} · Sugerido: ${precio.toFixed(2)}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {form.catalogo_precio_id && (
              <p className="text-[11px] text-green-700">Precio sugerido desde el catálogo: ${(form.precio_sugerido || 0).toFixed(2)}</p>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Descripción *</label>
              <Input placeholder="Ej: Cambio de aceite, Pastillas de freno..." value={form.descripcion} onChange={e => handleChange("descripcion", e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Tipo</label>
              <Select value={form.tipo} onValueChange={v => handleChange("tipo", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TIPOS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Técnico</label>
              <Select value={form.tecnico_nombre} onValueChange={v => handleChange("tecnico_nombre", v)}>
                <SelectTrigger><SelectValue placeholder="Seleccionar técnico" /></SelectTrigger>
                <SelectContent>
                  {tecnicos.map(e => <SelectItem key={e.id} value={e.nombre_completo}>{e.nombre_completo}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Cantidad</label>
                <Input type="number" min="1" value={form.cantidad} onChange={e => handleChange("cantidad", e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Precio unit.</label>
                <Input type="number" min="0" step="0.01" value={form.precio_unitario} onChange={e => handleChange("precio_unitario", e.target.value)} />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-sm font-medium text-gray-700">Subtotal: <span className="text-[#E31E24] font-bold">${calcSubtotal(form).toFixed(2)}</span></span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button>
              <Button size="sm" onClick={handleSave} disabled={saving} className="bg-[#E31E24] hover:bg-[#B71C1C]">
                {saving ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {trabajos.length === 0 && !showForm && (
          <div className="text-center py-10 text-gray-400">
            <Wrench className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No hay trabajos registrados</p>
          </div>
        )}
        {trabajosOrdenados.map(t => (
          <div key={t.id} className="flex flex-col gap-3 rounded-xl border bg-gray-50 p-3 sm:flex-row sm:items-start">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-sm text-gray-900">{t.descripcion}</span>
                <Badge className="text-xs bg-gray-200 text-gray-700">{t.tipo}</Badge>
              </div>
              {t.tecnico_nombre && <p className="text-xs text-gray-500 mt-0.5">Técnico: {t.tecnico_nombre}</p>}
              {!vistaTecnico && (
                <p className="text-xs text-gray-500">{t.cantidad} × ${(t.precio_unitario || 0).toFixed(2)} = <span className="font-semibold text-gray-800">${(t.subtotal || 0).toFixed(2)}</span></p>
              )}
              {t.tipo === "Repuesto" && puedeVerGastos && (() => {
                const compra = gastoParaTrabajo(gastosRepuestos, t.id);
                if (!compra) return null;
                const costo = costoTrabajoEnGasto(compra, t.id);
                return <p className="mt-1 rounded-md bg-emerald-50 px-2 py-1 text-xs text-emerald-800">Costo proveedor: ${costo.toFixed(2)} · Margen bruto estimado: ${((Number(t.subtotal) || 0) - costo).toFixed(2)} · {compra.proveedor || "Proveedor"}</p>;
              })()}
              {t.tipo === "Repuesto" && esSupervisor && (
                <Button size="sm" variant="outline" className="mt-2 min-h-9 gap-1 text-xs" onClick={() => abrirCompraProveedor(t)}>
                  <Receipt className="h-3.5 w-3.5" />
                  {gastoParaTrabajo(gastosRepuestos, t.id) ? "Editar factura del proveedor" : "Registrar compra al proveedor"}
                </Button>
              )}
              {t.precio_ajustado_por && <p className="text-[11px] text-green-700 mt-1">Revisado por: {t.precio_ajustado_por}{t.motivo_ajuste_precio ? ` · ${t.motivo_ajuste_precio}` : ""}</p>}
              {t.tipo === "Insumo" && esSupervisor && (
                <FacturaProveedorTrabajo trabajo={t} onUpdated={refetch} />
              )}
              <div className="mt-3 space-y-2">
                <p className="text-xs font-semibold text-gray-700">Evidencia fotográfica final</p>
                {Array.isArray(t.evidencia_urls) && t.evidencia_urls.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {t.evidencia_urls.map((fileUri, index) => <FotoRecepcion key={`${fileUri}-${index}`} fileUri={fileUri} alt={`Evidencia final ${index + 1}`} className="h-20 w-24 rounded-lg object-cover" />)}
                  </div>
                ) : <p className="text-xs text-gray-500">Sin fotos finales registradas</p>}
                <label className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 text-xs font-semibold text-gray-700 hover:bg-white ${subiendoEvidencia !== null ? "pointer-events-none opacity-60" : ""}`}>
                  {subiendoEvidencia === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  {subiendoEvidencia === t.id ? "Guardando foto…" : "Agregar foto final"}
                  <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={event => agregarEvidencia(t, event)} disabled={subiendoEvidencia !== null} />
                </label>
              </div>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap sm:flex-shrink-0">
              {esSupervisor && (
                <Button size="sm" variant="outline" className="min-h-10 flex-1 gap-1 px-2 text-xs sm:min-h-7 sm:flex-none" onClick={() => abrirRevision(t)}>
                  <ShieldCheck className="w-3 h-3" /> Revisar
                </Button>
              )}
              <Select
                value={t.estado}
                onValueChange={v => handleEstado(t, v)}
                disabled={vistaTecnico && t.tecnico_id !== usuario?.empleado_id}
              >
                <SelectTrigger className="h-10 w-full text-xs sm:h-7 sm:w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Pendiente">Pendiente</SelectItem>
                  <SelectItem value="En Proceso">En Proceso</SelectItem>
                  <SelectItem value="Completado">Completado</SelectItem>
                </SelectContent>
              </Select>
              {esSupervisor && (
                <Button size="icon" variant="ghost" className="h-7 w-7 text-red-400 hover:text-red-600" onClick={() => handleDelete(t)}>
                  <Trash2 className="w-3 h-3" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {!vistaTecnico && trabajos.length > 0 && (
        <div className="mt-4 bg-gray-900 text-white rounded-xl p-4 flex justify-between items-center">
          <span className="text-sm font-medium">Total trabajos</span>
          <span className="text-xl font-bold">${total.toFixed(2)}</span>
        </div>
      )}

      <GastoForm
        open={compraAbierta}
        gasto={gastoCompra}
        initialData={compraInicial}
        onClose={() => { setCompraAbierta(false); setGastoCompra(null); }}
        onSaved={() => { refetchGastos(); qc.invalidateQueries(["gastos-semana"]); }}
      />

      <Dialog open={!!trabajoEnRevision} onOpenChange={open => !open && setTrabajoEnRevision(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Revisar precio del trabajo</DialogTitle>
          </DialogHeader>
          {trabajoEnRevision && (
            <div className="space-y-4">
              <div className="rounded-lg bg-gray-50 p-3">
                <p className="font-medium text-sm">{trabajoEnRevision.descripcion}</p>
                <p className="text-xs text-gray-500 mt-1">
                  Precio sugerido: ${(trabajoEnRevision.precio_sugerido ?? trabajoEnRevision.precio_unitario ?? 0).toFixed(2)}
                </p>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Responsable de la revisión *</label>
                <Select value={ajuste.aprobado_por_nombre} onValueChange={v => setAjuste({ ...ajuste, aprobado_por_nombre: v })}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar responsable" /></SelectTrigger>
                  <SelectContent>
                    {empleados.filter(e => e.activo !== false).map(e => (
                      <SelectItem key={e.id} value={e.nombre_completo}>{e.nombre_completo} · {e.cargo || e.tipo}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Precio aprobado *</label>
                <Input type="number" min="0" step="0.01" value={ajuste.precio_aprobado}
                  onChange={e => setAjuste({ ...ajuste, precio_aprobado: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Motivo del cambio</label>
                <Input placeholder="Obligatorio si cambia el precio sugerido" value={ajuste.motivo}
                  onChange={e => setAjuste({ ...ajuste, motivo: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setTrabajoEnRevision(null)}>Cancelar</Button>
                <Button disabled={saving || !ajuste.aprobado_por_nombre} onClick={guardarRevision}
                  className="bg-[#E31E24] hover:bg-[#B71C1C]">
                  {saving ? "Guardando..." : "Guardar revisión"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}