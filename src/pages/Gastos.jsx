import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ChevronLeft, ChevronRight, Pencil, Plus, ReceiptText, Trash2 } from "lucide-react";
import GastoForm, { CATEGORIAS_GASTO } from "@/components/gastos/GastoForm";
import PagoGastoDialog from "@/components/gastos/PagoGastoDialog";
import PagosGastoDetalle from "@/components/gastos/PagosGastoDetalle";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const aFecha = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const usd = (n) => `$${(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const redondear = (n) => Math.round((n || 0) * 100) / 100;
const lineasGastoRepuesto = (g) => Array.isArray(g?.detalles_repuestos) && g.detalles_repuestos.length
  ? g.detalles_repuestos
  : (g?.trabajo_id ? [{ trabajo_id: g.trabajo_id, costo_total: g.monto }] : []);
const diaCorto = (s) => {
  if (!s) return "";
  const [y, m, d] = s.split("-");
  return `${Number(d)} ${MESES[Number(m) - 1]} ${y}`;
};

const COLOR_CATEGORIA = {
  "Repuestos": "bg-red-100 text-red-800",
  "Gasto de Taller": "bg-blue-100 text-blue-800",
  "Servicio del Local": "bg-purple-100 text-purple-800",
  "Suministros y Limpieza": "bg-teal-100 text-teal-800",
  "Otro": "bg-gray-100 text-gray-800",
};

const COLOR_ESTADO = {
  Pagada: "bg-green-100 text-green-800",
  Parcial: "bg-amber-100 text-amber-800",
  Pendiente: "bg-red-100 text-red-800",
};

export default function Gastos() {
  const [semanaOffset, setSemanaOffset] = useState(0);
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [gastos, setGastos] = useState([]);
  const [trabajos, setTrabajos] = useState([]);
  const [expedientes, setExpedientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState("todas");
  const [formAbierto, setFormAbierto] = useState(false);
  const [gastoEditando, setGastoEditando] = useState(null);
  const [gastoPago, setGastoPago] = useState(null);
  const [gastoDetalle, setGastoDetalle] = useState(null);
  const [entradasEfectivo, setEntradasEfectivo] = useState(null);

  const semana = useMemo(() => {
    const base = new Date();
    const dia = (base.getDay() + 6) % 7; // lunes = 0
    const ini = new Date(base);
    ini.setDate(base.getDate() - dia + semanaOffset * 7);
    const fin = new Date(ini);
    fin.setDate(ini.getDate() + 6);
    return { inicio: aFecha(ini), fin: aFecha(fin) };
  }, [semanaOffset]);

  const fechaInicioPeriodo = fechaInicio && fechaFin ? fechaInicio : semana.inicio;
  const fechaFinPeriodo = fechaInicio && fechaFin ? fechaFin : semana.fin;
  const rangoPersonalizado = Boolean(fechaInicio && fechaFin);

  const cargar = async () => {
    setCargando(true);
    try {
      const [rows, trabajosRows, expedientesRows] = await Promise.all([
        base44.entities.Gasto.list("-fecha_compra", 500),
        base44.entities.TrabajoExpediente.list("-created_date", 5000),
        base44.entities.Expediente.list("-created_date", 5000),
      ]);
      setGastos(Array.isArray(rows) ? rows : rows.items || []);
      setTrabajos(Array.isArray(trabajosRows) ? trabajosRows : trabajosRows.items || []);
      setExpedientes(Array.isArray(expedientesRows) ? expedientesRows : expedientesRows.items || []);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  useEffect(() => {
    let activo = true;
    base44.entities.Pago
      .list("-fecha_pago", 500)
      .then((p) => {
        if (!activo) return;
        const filas = Array.isArray(p) ? p : p.items || [];
        const enPeriodo = filas.filter((x) => (x.metodo_pago === "Efectivo")
          && (x.fecha_pago || "").slice(0, 10) >= fechaInicioPeriodo
          && (x.fecha_pago || "").slice(0, 10) <= fechaFinPeriodo);
        setEntradasEfectivo(redondear(enPeriodo.reduce((s, x) => s + (Number(x.monto) || 0), 0)));
      })
      .catch(() => { if (activo) setEntradasEfectivo(null); });
    return () => { activo = false; };
  }, [fechaInicioPeriodo, fechaFinPeriodo]);

  const gastosPeriodo = gastos.filter((g) => g.fecha_compra >= fechaInicioPeriodo && g.fecha_compra <= fechaFinPeriodo);
  const compradoPeriodo = redondear(gastosPeriodo.reduce((s, g) => s + (Number(g.monto) || 0), 0));
  const pagosPeriodo = gastos
    .flatMap((g) => (Array.isArray(g.pagos) ? g.pagos : []).map((p) => ({ ...p, metodo: p.metodo_pago })))
    .filter((p) => (p.fecha_pago || "").slice(0, 10) >= fechaInicioPeriodo && (p.fecha_pago || "").slice(0, 10) <= fechaFinPeriodo);
  const pagadoPeriodo = redondear(pagosPeriodo.reduce((s, p) => s + (Number(p.monto) || 0), 0));
  const salidasEfectivo = redondear(pagosPeriodo.filter((p) => p.metodo === "Efectivo").reduce((s, p) => s + (Number(p.monto) || 0), 0));
  const salidasCajaCobros = redondear(pagosPeriodo.filter((p) => p.metodo === "Efectivo" && p.origen_fondos === "Efectivo cobrado en caja").reduce((s, p) => s + (Number(p.monto) || 0), 0));
  const pendienteTotal = redondear(gastos.filter((g) => g.estado_pago !== "Pagada").reduce((s, g) => s + (Number(g.saldo_pendiente) || 0), 0));

  const etiquetaPeriodo = `${diaCorto(fechaInicioPeriodo)} al ${diaCorto(fechaFinPeriodo)}`;
  const trabajosMap = Object.fromEntries(trabajos.map((t) => [t.id, t]));
  const expedientesMap = Object.fromEntries(expedientes.map((e) => [e.id, e]));
  const trabajoIdsPeriodo = new Set(gastosPeriodo.filter((g) => g.categoria === "Repuestos").flatMap(lineasGastoRepuesto).map((d) => d.trabajo_id).filter(Boolean));
  const costosPorTrabajo = gastos.filter((g) => g.categoria === "Repuestos").reduce((acc, g) => {
    const lineas = lineasGastoRepuesto(g);
    const subtotal = lineas.reduce((s, d) => s + (Number(d.costo_total) || 0), 0);
    const cargosMenosDescuentos = (Number(g.otros_cargos_monto) || 0) - (Number(g.descuento_monto) || 0);
    lineas.forEach((d) => {
      if (!d.trabajo_id) return;
      const base = Number(d.costo_total) || 0;
      const prorrateo = subtotal > 0 ? cargosMenosDescuentos * (base / subtotal) : 0;
      acc[d.trabajo_id] = (acc[d.trabajo_id] || 0) + base + prorrateo;
    });
    return acc;
  }, {});
  const margenes = [...trabajoIdsPeriodo].map((id) => {
    const trabajo = trabajosMap[id];
    const gasto = gastosPeriodo.find((g) => lineasGastoRepuesto(g).some((d) => d.trabajo_id === id));
    const expediente = expedientesMap[trabajo?.expediente_id || gasto?.expediente_id];
    const costo = redondear(costosPorTrabajo[id] || 0);
    const venta = Number(trabajo?.subtotal) || 0;
    return { id, trabajo, gasto, expediente, costo, venta, margen: redondear(venta - costo) };
  }).filter((x) => x.trabajo);

  const lista = gastosPeriodo
    .filter((g) => categoriaFiltro === "todas" || g.categoria === categoriaFiltro)
    .filter((g) => {
      const t = busqueda.trim().toLowerCase();
      if (!t) return true;
      return [g.concepto, g.proveedor, g.numero_factura, g.categoria].some((v) => (v || "").toLowerCase().includes(t));
    });

  const eliminar = async (g) => {
    if (!window.confirm(`¿Eliminar el gasto "${g.concepto}"? Esta acción no se puede deshacer.`)) return;
    await base44.entities.Gasto.delete(g.id);
    cargar();
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gastos del Taller</h1>
          <p className="text-sm text-gray-500">Compras, servicios del local y suministros, con control de crédito y caja</p>
        </div>
        <Button
          onClick={() => { setGastoEditando(null); setFormAbierto(true); }}
          className="bg-[#E31E24] hover:bg-[#B71C1C] text-white"
        >
          <Plus className="w-4 h-4 mr-1" /> Registrar gasto
        </Button>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border bg-white p-3 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <label className="text-xs font-semibold text-gray-600">Desde</label>
          <Input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-gray-600">Hasta</label>
          <Input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />
        </div>
        {rangoPersonalizado ? (
          <Button variant="ghost" size="sm" onClick={() => { setFechaInicio(""); setFechaFin(""); setSemanaOffset(0); }}>Volver a la semana actual</Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setSemanaOffset((o) => o - 1)}><ChevronLeft className="w-4 h-4" /></Button>
            <span className="text-sm font-semibold text-gray-700">Semana del {etiquetaPeriodo}</span>
            <Button variant="outline" size="icon" onClick={() => setSemanaOffset((o) => o + 1)}><ChevronRight className="w-4 h-4" /></Button>
            {semanaOffset !== 0 && <Button variant="ghost" size="sm" onClick={() => setSemanaOffset(0)}>Volver a hoy</Button>}
          </div>
        )}
        {Boolean(fechaInicio || fechaFin) && !rangoPersonalizado && <p className="text-xs text-amber-700">Selecciona ambas fechas para aplicar el rango personalizado.</p>}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase text-gray-500">Comprado en el período</p>
            <p className="text-2xl font-bold text-gray-900">{usd(compradoPeriodo)}</p>
            <p className="text-xs text-gray-500">{gastosPeriodo.length} gastos registrados · {etiquetaPeriodo}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase text-gray-500">Pagado en el período</p>
            <p className="text-2xl font-bold text-gray-900">{usd(pagadoPeriodo)}</p>
            <p className="text-xs text-gray-500">Salidas en efectivo: {usd(salidasEfectivo)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase text-gray-500">Saldo pendiente de crédito</p>
            <p className="text-2xl font-bold text-red-600">{usd(pendienteTotal)}</p>
            <p className="text-xs text-gray-500">Obligaciones pendientes registradas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase text-gray-500">Flujo de caja registrado</p>
            {entradasEfectivo === null ? (
              <p className="text-sm text-gray-500">No se pudieron cargar los cobros en efectivo.</p>
            ) : (
              <>
                <p className={`text-2xl font-bold ${entradasEfectivo - salidasCajaCobros >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {usd(entradasEfectivo - salidasCajaCobros)}
                </p>
                <p className="text-xs text-gray-500">Cobros en efectivo: {usd(entradasEfectivo)} · Gastos asignados a caja: {usd(salidasCajaCobros)}</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input placeholder="Buscar concepto, proveedor o factura…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="sm:max-w-xs" />
        <Select value={categoriaFiltro} onValueChange={setCategoriaFiltro}>
          <SelectTrigger className="sm:w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas las categorías</SelectItem>
            {CATEGORIAS_GASTO.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Tabla */}
      <div className="rounded-xl border border-gray-200 bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Concepto</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead>Factura N°</TableHead>
              <TableHead>Forma</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Monto</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando && (
              <TableRow><TableCell colSpan={9} className="py-8 text-center text-gray-500">Cargando gastos…</TableCell></TableRow>
            )}
            {!cargando && lista.length === 0 && (
              <TableRow><TableCell colSpan={9} className="py-8 text-center text-gray-500">No hay gastos registrados en este período.</TableCell></TableRow>
            )}
            {!cargando && lista.map((g) => (
              <TableRow key={g.id}>
                <TableCell className="whitespace-nowrap">{diaCorto(g.fecha_compra)}</TableCell>
                <TableCell className="font-medium">{g.concepto}</TableCell>
                <TableCell>
                  <Badge className={COLOR_CATEGORIA[g.categoria] || "bg-gray-100 text-gray-800"}>{g.categoria}</Badge>
                </TableCell>
                <TableCell>{g.proveedor || "—"}</TableCell>
                <TableCell>{g.numero_factura || "—"}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {g.forma_pago === "Crédito" ? `Crédito` : `Contado · ${g.metodo_pago || ""}`}
                </TableCell>
                <TableCell>
                  <Badge className={COLOR_ESTADO[g.estado_pago] || "bg-gray-100 text-gray-800"}>
                    {g.estado_pago}
                    {g.estado_pago !== "Pagada" && Number(g.saldo_pendiente) > 0 ? ` · ${usd(g.saldo_pendiente)}` : ""}
                  </Badge>
                </TableCell>
                <TableCell className="text-right font-semibold">{usd(g.monto)}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    {g.estado_pago !== "Pagada" && Number(g.saldo_pendiente) > 0 && (
                      <Button variant="outline" size="sm" onClick={() => setGastoPago(g)}>Registrar pago</Button>
                    )}
                    {(g.pagos?.length || 0) > 0 && (
                      <Button variant="ghost" size="icon" title="Ver pagos" onClick={() => setGastoDetalle(g)}>
                        <ReceiptText className="w-4 h-4" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" title="Editar" onClick={() => { setGastoEditando(g); setFormAbierto(true); }}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="Eliminar" onClick={() => eliminar(g)}>
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="font-semibold text-gray-900">Margen bruto de repuestos</h2>
        <p className="mt-1 text-xs text-gray-500">Compara el precio en Trabajos con el costo neto de cada renglón. Flete y descuentos se distribuyen proporcionalmente; el IVA se muestra y cuadra en la factura, pero se mantiene separado del margen para revisión contable. No descuenta mano de obra.</p>
        {margenes.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">No hay compras de repuestos vinculadas a trabajos en este período.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Expediente</TableHead><TableHead>Repuesto</TableHead><TableHead>Factura / proveedor</TableHead><TableHead className="text-right">Venta al cliente</TableHead><TableHead className="text-right">Costo proveedor</TableHead><TableHead className="text-right">Margen bruto</TableHead></TableRow></TableHeader>
              <TableBody>{margenes.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>{m.expediente?.numero_expediente || "—"}</TableCell>
                  <TableCell>{m.trabajo?.descripcion || "—"}</TableCell>
                  <TableCell>{[m.gasto?.numero_factura, m.gasto?.proveedor].filter(Boolean).join(" · ") || "—"}</TableCell>
                  <TableCell className="text-right">{usd(m.venta)}</TableCell>
                  <TableCell className="text-right">{usd(m.costo)}</TableCell>
                  <TableCell className={`text-right font-semibold ${m.margen >= 0 ? "text-green-700" : "text-red-700"}`}>{usd(m.margen)}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </div>
        )}
      </div>

      <GastoForm
        open={formAbierto}
        gasto={gastoEditando}
        onClose={() => { setFormAbierto(false); setGastoEditando(null); }}
        onSaved={cargar}
      />
      <PagoGastoDialog
        gasto={gastoPago}
        open={!!gastoPago}
        onClose={() => setGastoPago(null)}
        onSaved={cargar}
      />
      <PagosGastoDetalle
        gasto={gastoDetalle}
        open={!!gastoDetalle}
        onClose={() => setGastoDetalle(null)}
      />
    </div>
  );
}