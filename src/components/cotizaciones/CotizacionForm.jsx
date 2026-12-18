import React, { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Save, X, Loader2, UserPlus, Plus, History } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import ClienteCombobox from "@/components/clientes/ClienteCombobox";
import ClienteForm from "@/components/clientes/ClienteForm";
import VehiculoForm from "@/components/vehiculos/VehiculoForm";
import ServicioSelector from "@/components/cotizaciones/ServicioSelector";
import ServicioItem from "@/components/cotizaciones/ServicioItem";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cargarConCache, estaEnLinea, encolar, esErrorDeRed, guardarCache } from "@/lib/offline";
import { numeroCotizacion, payloadCotizacion } from "@/lib/documentosCorreo";
import { revisarEdicionCotizacion } from "@/lib/cotizacionEditable";

export default function CotizacionForm({ cotizacion, onClose, modoEdicionDirecta = false }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [guardando, setGuardando] = useState(false);

  const esEdicionDirecta = !!cotizacion && modoEdicionDirecta;
  // Las cotizaciones no editables conservan el flujo de crear una versión nueva.
  const esNuevaVersion = !!cotizacion && !esEdicionDirecta;

  const [mostrarAltaCliente, setMostrarAltaCliente] = useState(false);
  const [mostrarAltaVehiculo, setMostrarAltaVehiculo] = useState(false);

  const [formData, setFormData] = useState(() => {
    if (cotizacion) {
      return {
        cliente_id: cotizacion.cliente_id || "",
        vehiculo_id: cotizacion.vehiculo_id || "",
        servicios: (cotizacion.servicios || []).map((s) => ({
          servicio_id: s.servicio_id || "",
          nombre: s.nombre || "",
          descripcion: s.descripcion || "",
          precio: Number(s.precio) || 0,
        })),
        descuento: Number(cotizacion.descuento) || 0,
        notas: cotizacion.notas || "",
        vigencia_dias: Number(cotizacion.vigencia_dias) || 15,
      };
    }
    return {
      cliente_id: "",
      vehiculo_id: "",
      servicios: [],
      descuento: 0,
      notas: "",
      vigencia_dias: 15,
    };
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes', 'cotizacion'],
    queryFn: () => cargarConCache('clientes-cotizacion', () =>
      base44.entities.Cliente.filter({}, 'nombre_completo', 2000)
    ),
    initialData: [],
  });

  const { data: vehiculos = [] } = useQuery({
    queryKey: ['vehiculos', 'cotizacion'],
    queryFn: () => cargarConCache('vehiculos-cotizacion', () =>
      base44.entities.Vehiculo.filter({}, '-created_date', 2000)
    ),
    initialData: [],
  });

  const { data: servicios = [] } = useQuery({
    queryKey: ['servicios'],
    queryFn: () => cargarConCache('servicios', () =>
      base44.entities.Servicio.filter({ activo: true }, 'nombre', 500)
    ),
    initialData: [],
  });

  const vehiculosFiltrados = formData.cliente_id
    ? vehiculos.filter(v => v.cliente_id === formData.cliente_id)
    : [];

  const subtotal = useMemo(
    () => formData.servicios.reduce((sum, s) => sum + (Number(s.precio) || 0), 0),
    [formData.servicios]
  );
  const descuento = Number(formData.descuento) || 0;
  const total = Math.max(subtotal - descuento, 0);

  const agregarServicio = (linea) => {
    setFormData(prev => ({ ...prev, servicios: [...prev.servicios, linea] }));
  };

  const actualizarServicio = (index, cambios) => {
    setFormData(prev => {
      const serviciosActualizados = [...prev.servicios];
      serviciosActualizados[index] = { ...serviciosActualizados[index], ...cambios };
      return { ...prev, servicios: serviciosActualizados };
    });
  };

  const eliminarServicio = (index) => {
    setFormData(prev => ({ ...prev, servicios: prev.servicios.filter((_, i) => i !== index) }));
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
    if (formData.servicios.some(s => !(s.nombre || "").trim())) return "Cada servicio necesita un nombre.";
    return null;
  };

  const construirDatos = () => ({
    cliente_id: formData.cliente_id,
    vehiculo_id: formData.vehiculo_id,
    servicios: formData.servicios.map(s => ({
      servicio_id: s.servicio_id || "",
      nombre: (s.nombre || "").trim(),
      descripcion: (s.descripcion || "").trim(),
      precio: Number(s.precio) || 0,
    })),
    subtotal,
    descuento,
    total,
    estado: "Pendiente",
    notas: formData.notas || "",
    vigencia_dias: Number(formData.vigencia_dias) || 15,
  });

  const guardarEnTelefono = (datos) => {
    encolar({
      tipo: "cotizacion-crear",
      datos: {
        ...datos,
        // Número provisional; el sistema le asigna el definitivo al sincronizar.
        numero_cotizacion: `COT-TEMP-${Date.now()}`,
        version: 1,
        vigente: true,
      },
      descripcion: "Cotización nueva",
    });
    queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    toast({
      title: "Guardada en el teléfono",
      description: "Se enviará al sistema cuando vuelva el internet.",
    });
    onClose();
  };

  const guardarEdicionEnTelefono = (datos) => {
    encolar({
      tipo: "cotizacion-actualizar",
      registro_id: cotizacion.id,
      datos,
      descripcion: "Edición de cotización",
    });
    queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    toast({
      title: "Edición guardada en el teléfono",
      description: "Se actualizará cuando vuelva la conexión, si la cotización sigue pendiente y sin factura.",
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

    const datos = construirDatos();

    if (!estaEnLinea()) {
      if (esNuevaVersion) {
        toast({
          variant: "destructive",
          title: "Necesitas conexión",
          description: "Para crear una nueva versión hay que estar en línea.",
        });
        return;
      }
      if (esEdicionDirecta) guardarEdicionEnTelefono(datos);
      else guardarEnTelefono(datos);
      return;
    }

    setGuardando(true);
    try {
      let guardada;
      if (esEdicionDirecta) {
        const revision = await revisarEdicionCotizacion(cotizacion.id);
        if (!revision.editable) {
          throw new Error("Solo se puede editar una cotización pendiente y sin factura asociada.");
        }
        guardada = await base44.entities.Cotizacion.update(cotizacion.id, datos);
      } else {
        const resNumero = await base44.functions.invoke('generarNumeroCotizacion', {});
        const nuevoNumero = resNumero.data?.numero_cotizacion;
        if (!nuevoNumero) throw new Error("No se pudo asignar el número de cotización.");

        guardada = await base44.entities.Cotizacion.create({
          ...datos,
          numero_cotizacion: nuevoNumero,
          version: esNuevaVersion ? (Number(cotizacion.version) || 1) + 1 : 1,
          cotizacion_origen_id: esNuevaVersion ? (cotizacion.cotizacion_origen_id || cotizacion.id) : undefined,
          vigente: true,
        });

        if (esNuevaVersion) {
          await base44.entities.Cotizacion.update(cotizacion.id, {
            vigente: false,
            reemplazada_por_id: guardada.id,
          });
        }
      }

      const numero = numeroCotizacion(guardada);
      const clienteCotizacion = clientes.find((item) => item.id === guardada.cliente_id);
      const vehiculoCotizacion = vehiculos.find((item) => item.id === guardada.vehiculo_id);
      const [resultadoCorreo, resultadoDrive] = await Promise.allSettled([
        base44.functions.invoke(
          "enviarCotizacionPDF",
          payloadCotizacion(guardada, clienteCotizacion, vehiculoCotizacion, "proautotallersv@gmail.com")
        ),
        base44.functions.invoke("archivarCotizacionDrive", {
          cotizacion_id: guardada.id,
          refresh: esEdicionDirecta,
        }),
      ]);
      const errorCorreoInterno = resultadoCorreo.status === "rejected"
        ? resultadoCorreo.reason?.response?.data?.error || resultadoCorreo.reason?.message || "Error de correo"
        : resultadoCorreo.value.data?.error;
      const errorDrive = resultadoDrive.status === "rejected"
        ? resultadoDrive.reason?.response?.data?.error || resultadoDrive.reason?.message || "Error de Drive"
        : resultadoDrive.value.data?.error;

      queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
      toast({
        variant: errorCorreoInterno || errorDrive ? "destructive" : undefined,
        title: errorCorreoInterno || errorDrive
          ? "Cotización guardada con acciones pendientes"
          : esEdicionDirecta ? "Cotización actualizada y sincronizada" : esNuevaVersion ? "Nueva versión guardada, enviada y archivada" : "Cotización guardada, enviada y archivada",
        description: `${esEdicionDirecta ? "Cotización actualizada." : `Número ${numero}.`} ${errorCorreoInterno
          ? `No se envió la copia al taller: ${errorCorreoInterno}.`
          : "Copia enviada al taller."} ${errorDrive
          ? `No se archivó en Drive: ${errorDrive}.`
          : "PDF guardado en Drive."}`,
      });
      onClose();
    } catch (error) {
      if (!esNuevaVersion && esErrorDeRed(error)) {
        if (esEdicionDirecta) guardarEdicionEnTelefono(datos);
        else guardarEnTelefono(datos);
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
      {esEdicionDirecta && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          Esta cotización se actualizará sin cambiar su número. Solo se permite mientras siga pendiente y sin factura asociada.
        </div>
      )}
      {esNuevaVersion && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <History className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Esta es una nueva versión de <strong>{numeroCotizacion(cotizacion)}</strong>. Al guardar se le asigna un
            número nuevo y la anterior queda guardada en el historial sin cambios.
          </p>
        </div>
      )}

      {/* Información Básica */}
      <Card className="border-gray-200">
        <CardContent className="p-4 sm:p-6 space-y-4">
          <h3 className="font-semibold text-lg text-gray-900">Información General</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-gray-700">Número de Cotización</Label>
              <Input
                value={esEdicionDirecta ? numeroCotizacion(cotizacion) : esNuevaVersion ? "Se asigna un número nuevo al guardar" : "Se asigna al guardar"}
                readOnly
                className="h-11 border-gray-300 bg-gray-50 text-gray-600"
              />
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
            <div>
              <h3 className="font-semibold text-lg text-gray-900">Servicios</h3>
              <p className="text-xs text-gray-500">
                Busca uno del catálogo o escribe uno nuevo; nombre, descripción y precio se pueden cambiar.
              </p>
            </div>
            <ServicioSelector servicios={servicios} onSelect={agregarServicio} />
          </div>

          {formData.servicios.length > 0 ? (
            <div className="space-y-3">
              {formData.servicios.map((servicio, index) => (
                <ServicioItem
                  key={index}
                  servicio={servicio}
                  index={index}
                  onChange={actualizarServicio}
                  onRemove={eliminarServicio}
                />
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-gray-500">
              <p>No hay servicios agregados</p>
              <p className="text-sm">Usa el botón "Agregar servicio"</p>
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
            <span className="text-xl font-semibold text-gray-900">${subtotal.toFixed(2)}</span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <Label className="text-gray-700">Descuento:</Label>
            <div className="flex items-center gap-2">
              <span className="text-gray-600">$</span>
              <Input
                type="number"
                inputMode="decimal"
                value={formData.descuento}
                onChange={(e) => handleChange('descuento', e.target.value)}
                className="h-10 w-28 text-right"
                step="0.01"
                min="0"
                max={subtotal}
              />
            </div>
          </div>

          <div className="border-t pt-3">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold text-gray-900">Total:</span>
              <span className="text-2xl sm:text-3xl font-bold text-[#E31E24]">
                ${total.toFixed(2)}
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
          {guardando ? 'Guardando...' : esEdicionDirecta ? estaEnLinea() ? 'Actualizar cotización' : 'Guardar edición en el teléfono' : estaEnLinea() ? 'Guardar Cotización' : 'Guardar en el teléfono'}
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