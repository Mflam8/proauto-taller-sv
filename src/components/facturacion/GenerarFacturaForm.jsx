import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { esDueno } from "@/lib/permissions";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Save, Receipt, User, Car, Trash2, Plus, UserCheck } from "lucide-react";
import ClienteCombobox from "@/components/clientes/ClienteCombobox";
import { estaEnLinea } from "@/lib/offline";

const IVA_RATE = 0.13;

export default function GenerarFacturaForm({ expediente, cliente, vehiculo, onSuccess, onClose }) {
  const queryClient = useQueryClient();

  const { data: trabajos = [] } = useQuery({
    queryKey: ["trabajos", expediente.id],
    queryFn: () => base44.entities.TrabajoExpediente.filter({ expediente_id: expediente.id }),
    enabled: !!expediente.id,
  });

  const { data: cotizacion, isLoading: cargandoCotizacion } = useQuery({
    queryKey: ["cotizacion-expediente", expediente.cotizacion_id],
    queryFn: () => base44.entities.Cotizacion.get(expediente.cotizacion_id),
    enabled: !!expediente.cotizacion_id,
  });

  const trabajosOrdenados = [...trabajos].sort((a, b) => {
    const fechaA = a.created_date ? new Date(a.created_date).getTime() : 0;
    const fechaB = b.created_date ? new Date(b.created_date).getTime() : 0;
    return fechaA - fechaB;
  });

  // If the expediente came from an approved quote, invoice its saved service snapshot.
  const itemsCotizacion = cotizacion ? [
    ...(cotizacion.servicios || []).map(servicio => ({
      descripcion: servicio.descripcion ? `${servicio.nombre}: ${servicio.descripcion}` : servicio.nombre,
      cantidad: 1,
      precio_unitario: Number(servicio.precio) || 0,
      subtotal: Number(servicio.precio) || 0,
    })),
    ...(Number(cotizacion.descuento) > 0 ? [{
      descripcion: `Descuento cotización ${cotizacion.numero_cotizacion || ""}`.trim(),
      cantidad: 1,
      precio_unitario: -Number(cotizacion.descuento),
      subtotal: -Number(cotizacion.descuento),
    }] : []),
  ] : [];

  const initialItems = trabajosOrdenados.length
    ? trabajosOrdenados.map(t => ({
        descripcion: t.descripcion,
        cantidad: t.cantidad || 1,
        precio_unitario: t.precio_unitario || 0,
        subtotal: t.subtotal || 0,
      }))
    : itemsCotizacion;

  const [items, setItems] = useState(null); // null = not yet initialized
  const [formaPago, setFormaPago] = useState("Contado");
  const [aplicaIva, setAplicaIva] = useState(true);
  const [numeroFactura, setNumeroFactura] = useState("");
  const [clienteFacturacionId, setClienteFacturacionId] = useState(expediente.cliente_id || "");
  const [newItem, setNewItem] = useState({ descripcion: "", cantidad: 1, precio_unitario: 0 });
  const [motivoExcepcion, setMotivoExcepcion] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const generandoRef = useRef(false);

  const { data: clientes = [] } = useQuery({
    queryKey: ["clientes"],
    queryFn: () => base44.entities.Cliente.list(),
  });
  const { data: usuario } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const esGerencia = esDueno(usuario);

  const clienteFacturacion = clientes.find(c => c.id === clienteFacturacionId) || cliente;

  // Fetch next auto-generated invoice number
  const { data: numeroAuto } = useQuery({
    queryKey: ["nextFacturaNumber"],
    queryFn: async () => {
      const res = await base44.functions.invoke('generarNumeroFactura', {});
      return res.data?.numero_factura || "1";
    },
  });

  useEffect(() => {
    if (numeroAuto && !numeroFactura) {
      setNumeroFactura(numeroAuto);
    }
  }, [numeroAuto]);

  // Initialize items from trabajos once loaded
  const displayItems = items ?? initialItems;

  // Ganancia del taller: solo mano de obra (sin repuestos ni insumos, que son gastos a terceros)
  const gananciaManoObra = Math.round(
    trabajosOrdenados
      .filter(t => t.tipo !== "Repuesto" && t.tipo !== "Insumo")
      .reduce((sum, t) => sum + (t.subtotal || 0), 0) * 100
  ) / 100;

  const importeBruto = displayItems.reduce((sum, item) => sum + (item.subtotal || item.cantidad * item.precio_unitario), 0);
  const importeNeto = importeBruto;
  const iva = aplicaIva ? Math.round(importeNeto * IVA_RATE * 100) / 100 : 0;
  const totalFactura = Math.round((importeNeto + iva) * 100) / 100;

  const handleRemoveItem = (index) => {
    const current = items ?? [...initialItems];
    setItems(current.filter((_, i) => i !== index));
  };

  const handleAddItem = () => {
    if (!newItem.descripcion) return;
    const sub = newItem.cantidad * newItem.precio_unitario;
    const current = items ?? [...initialItems];
    setItems([...current, { ...newItem, subtotal: sub }]);
    setNewItem({ descripcion: "", cantidad: 1, precio_unitario: 0 });
  };

  const createFacturaMutation = useMutation({
    mutationFn: async () => {
      // El servidor asigna el número, valida que no exista otra factura para este
      // expediente y actualiza los totales (evita duplicados por doble clic o reintentos).
      const res = await base44.functions.invoke('crearFactura', {
        factura: {
          expediente_id: expediente.id,
          fecha_emision: new Date().toISOString(),
          cliente_id: clienteFacturacionId,
          vehiculo_id: expediente.vehiculo_id,
          forma_pago: formaPago,
          aplica_iva: aplicaIva,
          items: displayItems,
          subtotal: importeBruto,
          importe_neto: importeNeto,
          iva: iva,
          total: totalFactura,
          ganancia_mano_obra: gananciaManoObra,
          ...(!vehiculo ? { excepcion_recepcion_motivo: motivoExcepcion.trim() } : {}),
        },
      });

      if (!res.data?.factura) {
        throw new Error(res.data?.error || "No se pudo generar la factura.");
      }
      const factura = res.data.factura;

      // Registro interno de creación (solo visible para el dueño)
      base44.functions.invoke('registrarEventoFactura', {
        evento: 'Creación',
        factura: {
          id: factura.id,
          numero_factura: factura.numero_factura || numeroFactura,
          cliente_nombre: clienteFacturacion?.nombre_completo || '',
          vehiculo_desc: vehiculo ? `${vehiculo.marca} ${vehiculo.modelo}` : '',
          expediente_id: expediente.id,
          monto_total: totalFactura,
        },
      }).catch(() => {});

      return factura;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["facturas"] });
      queryClient.invalidateQueries({ queryKey: ["expediente", expediente.id] });
      if (onSuccess) onSuccess();
    },
    onError: (error) => {
      setErrorMsg(error.response?.data?.error || error.message || "No se pudo generar la factura.");
      queryClient.invalidateQueries({ queryKey: ["expediente", expediente.id] });
    },
  });

  const handleGenerar = () => {
    if (generandoRef.current) return;
    if (!estaEnLinea()) {
      setErrorMsg("Necesitas conexión para generar la factura (el número lo asigna el sistema). Inténtalo cuando vuelva el internet.");
      return;
    }
    generandoRef.current = true;
    setErrorMsg("");
    createFacturaMutation.mutate(undefined, {
      onSettled: () => { generandoRef.current = false; },
    });
  };

  return (
    <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
      {/* Header info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3 bg-gray-50 rounded-lg border">
          <div className="flex items-center gap-2 mb-2">
            <UserCheck className="w-4 h-4 text-[#E31E24]" />
            <p className="text-xs font-semibold text-gray-600">Facturar a (cliente para facturación)</p>
          </div>
          <ClienteCombobox
            clientes={clientes}
            value={clienteFacturacionId}
            onChange={setClienteFacturacionId}
            placeholder="Seleccionar cliente para facturar..."
          />
          {clienteFacturacion?.direccion && (
            <p className="text-xs text-gray-500 mt-1">{clienteFacturacion.direccion}</p>
          )}
          {clienteFacturacion?.dui && (
            <p className="text-xs text-gray-500">DUI: {clienteFacturacion.dui}{clienteFacturacion.nit ? ` · NIT: ${clienteFacturacion.nit}` : ""}</p>
          )}
        </div>
        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border">
          <Car className="w-5 h-5 text-gray-400" />
          <div>
            <p className="text-xs text-gray-500">Vehículo</p>
            <p className="font-semibold text-sm">
              {vehiculo ? `${vehiculo.marca} ${vehiculo.modelo} ${vehiculo.anio || ""}` : "Servicio sin vehículo"}
            </p>
            {vehiculo?.placa && <p className="text-xs text-gray-500">Placa: {vehiculo.placa}</p>}
          </div>
        </div>
      </div>

      {!vehiculo && (
        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="font-semibold text-amber-900">Excepción gerencial: servicio sin vehículo</p>
          {esGerencia ? <>
            <Label htmlFor="motivo-excepcion-recepcion">Explica por qué se factura sin inspección fotográfica *</Label>
            <Textarea id="motivo-excepcion-recepcion" value={motivoExcepcion} onChange={event => setMotivoExcepcion(event.target.value)} rows={3} maxLength={1000} placeholder="Motivo de la excepción" />
          </> : <p className="text-sm text-amber-800">Solo Gerencia puede autorizar esta excepción y debe dejar el motivo registrado.</p>}
        </div>
      )}

      {/* Factura fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-gray-600">N° Factura (automático)</Label>
          <Input
            value={numeroFactura || "..."}
            readOnly
            className="h-10 bg-gray-100 font-mono font-semibold text-gray-700 cursor-not-allowed"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-gray-600">Forma de Pago</Label>
          <Select value={formaPago} onValueChange={setFormaPago}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Contado">Contado</SelectItem>
              <SelectItem value="Crédito">Crédito</SelectItem>
              <SelectItem value="Mixto">Mixto</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Items table */}
      <div>
        <h4 className="text-sm font-semibold text-gray-700 mb-2">Detalle de Servicios</h4>
        {expediente.cotizacion_id && cargandoCotizacion && (
          <p className="mb-2 text-sm text-gray-500">Cargando servicios de la cotización aprobada...</p>
        )}
        
        {/* Header */}
        <div className="hidden md:grid grid-cols-12 gap-2 text-xs font-semibold text-gray-500 px-3 py-2 bg-gray-100 rounded-t-lg">
          <span className="col-span-1">Cant</span>
          <span className="col-span-6">Descripción</span>
          <span className="col-span-2 text-right">Precio</span>
          <span className="col-span-2 text-right">Total</span>
          <span className="col-span-1"></span>
        </div>

        <div className="space-y-1 border rounded-b-lg divide-y">
          {displayItems.map((item, index) => (
            <div key={index} className="px-3 py-2.5 text-sm">
              {/* Teléfono: una tarjeta por ítem */}
              <div className="flex items-start justify-between gap-2 md:hidden">
                <div className="min-w-0">
                  <p className="break-words font-medium text-gray-900">{item.descripcion}</p>
                  <p className="text-xs text-gray-500">{item.cantidad} × ${(item.precio_unitario || 0).toFixed(2)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="font-semibold text-gray-900">
                    ${(item.subtotal || item.cantidad * item.precio_unitario).toFixed(2)}
                  </span>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-red-400 hover:text-red-600"
                    onClick={() => handleRemoveItem(index)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
              {/* Escritorio: fila de tabla */}
              <div className="hidden grid-cols-12 items-center gap-2 md:grid">
                <span className="col-span-1 text-gray-700">{item.cantidad}</span>
                <span className="col-span-6 font-medium text-gray-900">{item.descripcion}</span>
                <span className="col-span-2 text-right text-gray-700">${(item.precio_unitario || 0).toFixed(2)}</span>
                <span className="col-span-2 text-right font-semibold text-gray-900">
                  ${(item.subtotal || item.cantidad * item.precio_unitario).toFixed(2)}
                </span>
                <div className="col-span-1 text-right">
                  <Button size="icon" variant="ghost" className="h-6 w-6 text-red-400 hover:text-red-600"
                    onClick={() => handleRemoveItem(index)}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Add extra item */}
        <div className="mt-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <p className="text-xs font-semibold text-blue-700 mb-2">Agregar ítem adicional</p>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-12 md:items-end">
            <div className="col-span-1">
              <Input type="number" min="1" value={newItem.cantidad} className="h-10 text-sm md:h-8 md:text-xs"
                onChange={(e) => setNewItem({ ...newItem, cantidad: parseFloat(e.target.value) || 1 })} />
            </div>
            <div className="col-span-2 md:col-span-6">
              <Input placeholder="Descripción" value={newItem.descripcion} className="h-10 text-sm md:h-8 md:text-xs"
                onChange={(e) => setNewItem({ ...newItem, descripcion: e.target.value })} />
            </div>
            <div className="col-span-1 md:col-span-2">
              <Input type="number" step="0.01" min="0" placeholder="Precio" value={newItem.precio_unitario || ""} className="h-10 text-sm md:h-8 md:text-xs"
                onChange={(e) => setNewItem({ ...newItem, precio_unitario: parseFloat(e.target.value) || 0 })} />
            </div>
            <div className="col-span-1 md:col-span-3">
              <Button size="sm" variant="outline" className="h-10 w-full text-xs md:h-8" onClick={handleAddItem}>
                <Plus className="w-3 h-3 mr-1" /> Agregar
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Totals - mimicking POS ticket */}
      <div className="bg-gray-900 text-white rounded-xl p-5 space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-gray-300">Importe Bruto</span>
          <span className="font-medium">${importeBruto.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-300">Importe Neto</span>
          <span className="font-medium">${importeNeto.toFixed(2)}</span>
        </div>
        <div className="flex justify-between items-center text-sm">
          <div className="flex items-center gap-3">
            <span className="text-gray-300">IVA (13%)</span>
            <div className="flex items-center gap-2">
              <Switch
                checked={aplicaIva}
                onCheckedChange={setAplicaIva}
                className="data-[state=checked]:bg-green-500 data-[state=unchecked]:bg-gray-600"
              />
              <span className="text-xs text-gray-400">{aplicaIva ? "Aplica" : "No aplica"}</span>
            </div>
          </div>
          <span className="font-medium">${iva.toFixed(2)}</span>
        </div>
        <div className="border-t border-gray-700 pt-2 mt-2 flex justify-between text-lg">
          <span className="font-bold">Total Factura</span>
          <span className="font-bold text-green-400">${totalFactura.toFixed(2)}</span>
        </div>
        <div className="border-t border-gray-700 pt-2 mt-2 flex justify-between text-sm">
          <span className="text-gray-300">Ganancia del taller (mano de obra)</span>
          <span className="font-bold text-emerald-400">${gananciaManoObra.toFixed(2)}</span>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-3 pt-2 border-t">
        <Button variant="outline" onClick={onClose}>Cancelar</Button>
        <Button
          onClick={handleGenerar}
          disabled={createFacturaMutation.isPending || cargandoCotizacion || displayItems.length === 0 || (!vehiculo && (!esGerencia || !motivoExcepcion.trim()))}
          className="bg-gradient-to-r from-[#E31E24] to-[#B71C1C] hover:from-[#B71C1C] hover:to-[#8B0000] text-white shadow-md gap-2"
        >
          <Receipt className="w-4 h-4" />
          {createFacturaMutation.isPending ? "Generando..." : cargandoCotizacion ? "Cargando cotización..." : "Generar Factura"}
        </Button>
      </div>
    </div>
  );
}