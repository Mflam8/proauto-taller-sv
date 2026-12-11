import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Save, X, Trash2, Loader2, UserPlus, Plus } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import ClienteCombobox from "@/components/clientes/ClienteCombobox";
import ClienteForm from "@/components/clientes/ClienteForm";
import VehiculoForm from "@/components/vehiculos/VehiculoForm";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cargarConCache, estaEnLinea, encolar, esErrorDeRed, guardarCache } from "@/lib/offline";

export default function CotizacionForm({ cotizacion, onClose }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [guardando, setGuardando] = useState(false);

  const [mostrarAltaCliente, setMostrarAltaCliente] = useState(false);
  const [mostrarAltaVehiculo, setMostrarAltaVehiculo] = useState(false);
  const [formData, setFormData] = useState(cotizacion || {
    numero_cotizacion: `COT-${Date.now().toString().slice(-6)}`,
    cliente_id: "",
    vehiculo_id: "",
    servicios: [],
    subtotal: 0,
    descuento: 0,
    total: 0,
    estado: "Pendiente",
    notas: "",
    vigencia_dias: 15
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes', 'cotizacion'],
    queryFn: () => cargarConCache('clientes-cotizacion', () =>
      base44.entities.Cliente.filter({}, { limit: 2000, sort: 'nombre_completo' }).then(p => p.items)
    ),
    initialData: [],
  });

  const { data: vehiculos = [] } = useQuery({
    queryKey: ['vehiculos', 'cotizacion'],
    queryFn: () => cargarConCache('vehiculos-cotizacion', () =>
      base44.entities.Vehiculo.filter({}, { limit: 2000 }).then(p => p.items)
    ),
    initialData: [],
  });

  const { data: servicios = [] } = useQuery({
    queryKey: ['servicios'],
    queryFn: () => cargarConCache('servicios', () =>
      base44.entities.Servicio.filter({ activo: true }, { limit: 500 }).then(p => p.items)
    ),
    initialData: [],
  });

  const vehiculosFiltrados = formData.cliente_id
    ? vehiculos.filter(v => v.cliente_id === formData.cliente_id)
    : [];

  const calcularTotales = (serviciosActualizados, descuento) => {
    const subtotal = serviciosActualizados.reduce((sum, s) => sum + (Number(s.precio) || 0), 0);
    const total = subtotal - (Number(descuento) || 0);
    return { subtotal, total };
  };

  const handleAgregarServicio = (servicioId) => {
    const servicio = servicios.find(s => s.id === servicioId);
    if (!servicio) return;
    const nuevosServicios = [...formData.servicios, {
      servicio_id: servicio.id,
      nombre: servicio.nombre,
      descripcion: servicio.descripcion,
      precio: servicio.precio_base
    }];
    const { subtotal, total } = calcularTotales(nuevosServicios, formData.descuento);
    setFormData(prev => ({ ...prev, servicios: nuevosServicios, subtotal, total }));
  };

  const handleEliminarServicio = (index) => {
    const nuevosServicios = formData.servicios.filter((_, i) => i !== index);
    const { subtotal, total } = calcularTotales(nuevosServicios, formData.descuento);
    setFormData(prev => ({ ...prev, servicios: nuevosServicios, subtotal, total }));
  };

  const handleCambiarPrecio = (index, nuevoPrecio) => {
    const nuevosServicios = [...formData.servicios];
    nuevosServicios[index] = { ...nuevosServicios[index], precio: parseFloat(nuevoPrecio) || 0 };
    const { subtotal, total } = calcularTotales(nuevosServicios, formData.descuento);
    setFormData(prev => ({ ...prev, servicios: nuevosServicios, subtotal, total }));
  };

  const handleCambiarDescuento = (descuento) => {
    const descuentoNum = parseFloat(descuento) || 0;
    const { subtotal, total } = calcularTotales(formData.servicios, descuentoNum);
    setFormData(prev => ({ ...prev, descuento: descuentoNum, subtotal, total }));
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleClienteCreado = (cliente) => {
    const actualizados = [...(queryClient.getQueryData(['clientes', 'cotizacion']) || []), cliente]
      .sort((a, b) => (a.nombre_completo || '').localeCompare(b.nombre_completo || '', 'es', { sensitivity: 'base' }));
    queryClient.setQueryData(['clientes', 'cotizacion'], actualizados);
    guardarCache('clientes-cotizacion', actualizados);
    setFormData(prev => ({ ...prev, cliente_id: cliente.id, vehiculo_id: '' }));
    setMostrarAltaCliente(false);
  };

  const handleVehiculoCreado = (vehiculo) => {
    const actualizados = [...(queryClient.getQueryData(['vehiculos', 'cotizacion']) || []), vehiculo];
    queryClient.setQueryData(['vehiculos', 'cotizacion'], actualizados);
    guardarCache('vehiculos-cotizacion', actualizados);
    setFormData(prev => ({ ...prev, vehiculo_id: vehiculo.id }));
    setMostrarAltaVehiculo(false);
  };

  const validar = () => {
    if (!formData.cliente_id) return "Selecciona el cliente.";
    if (!formData.vehiculo_id) return "Selecciona el vehículo del cliente.";
    if (!formData.servicios.length) return "Agrega al menos un servicio.";
    return null;
  };

  const guardarEnTelefono = (datos) => {
    encolar({
      tipo: cotizacion?.id ? "cotizacion-actualizar" : "cotizacion-crear",
      registro_id: cotizacion?.id,
      datos,
      descripcion: `Cotización ${datos.numero_cotizacion}`,
    });
    queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    toast({
      title: "Guardada en el teléfono",
      description: "Se enviará al sistema cuando vuelva el internet.",
    });
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problema = validar();
    if (problema) {
      toast({ variant: "destructive", title: "Falta información", description: problema });
      return;
    }

    const datos = {
      ...formData,
      subtotal: Number(formData.subtotal) || 0,
      descuento: Number(formData.descuento) || 0,
      total: Number(formData.total) || 0,
    };

    if (!estaEnLinea()) {
      guardarEnTelefono(datos);
      return;
    }

    setGuardando(true);
    try {
      if (cotizacion?.id) {
        await base44.entities.Cotizacion.update(cotizacion.id, datos);
      } else {
        await base44.entities.Cotizacion.create(datos);
      }
      queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
      toast({ title: "Cotización guardada" });
      onClose();
    } catch (error) {
      if (esErrorDeRed(error)) {
        guardarEnTelefono(datos);
      } else {
        toast({
          variant: "destructive",
          title: "No se guardó la cotización",
          description: error.message || "Vuelve a intentarlo.",
        });
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Información Básica */}
      <Card className="border-gray-200">
        <CardContent className="p-4 sm:p-6 space-y-4">
          <h3 className="font-semibold text-lg text-gray-900">Información General</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-gray-700">Número de Cotización</Label>
              <Input value={formData.numero_cotizacion} readOnly className="h-11 border-gray-300 bg-gray-50" />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold text-gray-700">Vigencia (días)</Label>
              <Input
                type="number"
                inputMode="numeric"
                value={formData.vigencia_dias}
                onChange={(e) => handleChange('vigencia_dias', parseInt(e.target.value) || 0)}
                className="h-11 border-gray-300 focus:border-[#E31E24]"
                min="1"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-sm font-semibold text-gray-700">Cliente *</Label>
                <Button type="button" variant="outline" size="sm" onClick={() => setMostrarAltaCliente(true)} className="h-8 shrink-0 px-2 text-xs">
                  <UserPlus className="mr-1 h-4 w-4" /> Agregar cliente
                </Button>
              </div>
              <ClienteCombobox
                clientes={clientes}
                value={formData.cliente_id}
                onChange={(value) => {
                  handleChange('cliente_id', value);
                  handleChange('vehiculo_id', '');
                }}
                placeholder="Escribe el nombre del cliente"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-sm font-semibold text-gray-700">Vehículo *</Label>
                {formData.cliente_id && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setMostrarAltaVehiculo(true)} className="h-8 shrink-0 px-2 text-xs">
                    <Plus className="mr-1 h-4 w-4" /> Agregar vehículo
                  </Button>
                )}
              </div>
              <Select
                value={formData.vehiculo_id || undefined}
                onValueChange={(value) => handleChange('vehiculo_id', value)}
                disabled={!formData.cliente_id}
              >
                <SelectTrigger className="h-11 border-gray-300 focus:border-[#E31E24]">
                  <SelectValue placeholder={formData.cliente_id ? "Selecciona un vehículo" : "Primero selecciona un cliente"} />
                </SelectTrigger>
                <SelectContent>
                  {vehiculosFiltrados.map(vehiculo => (
                    <SelectItem key={vehiculo.id} value={vehiculo.id}>
                      {vehiculo.marca} {vehiculo.modelo} - {vehiculo.placa}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formData.cliente_id && vehiculosFiltrados.length === 0 && (
                <p className="text-xs text-amber-700">Este cliente no tiene vehículos registrados.</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Servicios */}
      <Card className="border-gray-200">
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="font-semibold text-lg text-gray-900">Servicios</h3>
            <Select onValueChange={handleAgregarServicio}>
              <SelectTrigger className="h-10 w-full border-gray-300 sm:w-64">
                <SelectValue placeholder="+ Agregar servicio" />
              </SelectTrigger>
              <SelectContent>
                {servicios.map(servicio => (
                  <SelectItem key={servicio.id} value={servicio.id}>
                    {servicio.nombre} - ${servicio.precio_base}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {formData.servicios.length > 0 ? (
            <div className="space-y-3">
              {formData.servicios.map((servicio, index) => (
                <div key={index} className="rounded-lg bg-gray-50 p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-gray-900 break-words">{servicio.nombre}</p>
                      {servicio.descripcion && (
                        <p className="mt-1 text-sm text-gray-600 break-words">{servicio.descripcion}</p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleEliminarServicio(index)}
                      className="shrink-0 text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-sm text-gray-600">Precio $</span>
                    <Input
                      type="number"
                      inputMode="decimal"
                      value={servicio.precio}
                      onChange={(e) => handleCambiarPrecio(index, e.target.value)}
                      className="h-10 w-full text-right font-semibold sm:w-32"
                      step="0.01"
                      min="0"
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-gray-500">
              <p>No hay servicios agregados</p>
              <p className="text-sm">Selecciona servicios en el menú superior</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Totales */}
      <Card className="border-gray-200 bg-gradient-to-br from-gray-50 to-white">
        <CardContent className="p-4 sm:p-6 space-y-4">
          <h3 className="font-semibold text-lg text-gray-900">Resumen</h3>

          <div className="flex items-center justify-between">
            <span className="text-gray-700">Subtotal:</span>
            <span className="text-xl font-semibold text-gray-900">${(Number(formData.subtotal) || 0).toFixed(2)}</span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <Label className="text-gray-700">Descuento:</Label>
            <div className="flex items-center gap-2">
              <span className="text-gray-600">$</span>
              <Input
                type="number"
                inputMode="decimal"
                value={formData.descuento}
                onChange={(e) => handleCambiarDescuento(e.target.value)}
                className="h-10 w-28 text-right"
                step="0.01"
                min="0"
                max={formData.subtotal}
              />
            </div>
          </div>

          <div className="border-t pt-3">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold text-gray-900">Total:</span>
              <span className="text-2xl sm:text-3xl font-bold text-[#E31E24]">
                ${(Number(formData.total) || 0).toFixed(2)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notas */}
      <Card className="border-gray-200">
        <CardContent className="p-4 sm:p-6">
          <Label className="mb-2 block text-sm font-semibold text-gray-700">Notas</Label>
          <Textarea
            value={formData.notas}
            onChange={(e) => handleChange('notas', e.target.value)}
            placeholder="Información adicional sobre la cotización"
            rows={3}
            className="resize-none border-gray-300 focus:border-[#E31E24]"
          />
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} className="border-gray-300 hover:bg-gray-50">
          <X className="w-4 h-4 mr-2" />
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={guardando}
          className="bg-gradient-to-r from-[#E31E24] to-[#B71C1C] text-white shadow-md hover:from-[#B71C1C] hover:to-[#E31E24]"
        >
          {guardando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          {guardando ? 'Guardando...' : estaEnLinea() ? 'Guardar Cotización' : 'Guardar en el teléfono'}
        </Button>
      </div>
    </form>
    <Dialog open={mostrarAltaCliente} onOpenChange={setMostrarAltaCliente}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Agregar cliente</DialogTitle></DialogHeader>
        <ClienteForm onClose={() => setMostrarAltaCliente(false)} onSaved={handleClienteCreado} />
      </DialogContent>
    </Dialog>
    <Dialog open={mostrarAltaVehiculo} onOpenChange={setMostrarAltaVehiculo}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Agregar vehículo</DialogTitle></DialogHeader>
        <VehiculoForm key={formData.cliente_id} clienteId={formData.cliente_id} onClose={() => setMostrarAltaVehiculo(false)} onSaved={handleVehiculoCreado} />
      </DialogContent>
    </Dialog>
    </>
  );
}