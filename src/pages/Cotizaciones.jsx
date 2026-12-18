import React, { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { FileText, Search, Plus, Eye, CheckCircle, XCircle, Clock, Mail, Download, Loader2, RefreshCw, History } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import CotizacionForm from "../components/cotizaciones/CotizacionForm.jsx";
import CotizacionDetalle from "../components/cotizaciones/CotizacionDetalle.jsx";
import EnviarDocumentoDialog from "@/components/correo/EnviarDocumentoDialog";
import { payloadCotizacion, numeroCotizacion } from "@/lib/documentosCorreo";
import { cargarConCache, cotizacionesPendientes } from "@/lib/offline";
import { useCola } from "@/hooks/useOffline";
import { descargarCotizacionPDF } from "@/lib/descargarPdf";
import { useToast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import { aprobarCotizacionConExpediente } from "@/lib/aprobarCotizacion";

export default function Cotizaciones() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterEstado, setFilterEstado] = useState("all");
  const [mostrarHistorial, setMostrarHistorial] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingCotizacion, setEditingCotizacion] = useState(null);
  const [modoEdicionDirecta, setModoEdicionDirecta] = useState(false);
  const [selectedCotizacion, setSelectedCotizacion] = useState(null);
  const [cotizacionParaCorreo, setCotizacionParaCorreo] = useState(null);
  const [descargandoId, setDescargandoId] = useState(null);
  const queryClient = useQueryClient();

  const { data: cotizaciones = [], isLoading } = useQuery({
    queryKey: ['cotizaciones'],
    queryFn: () => cargarConCache('cotizaciones', () => base44.entities.Cotizacion.list('-created_date')),
    initialData: [],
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

  // Cotizaciones guardadas en el teléfono que todavía no llegan al sistema.
  const cola = useCola();
  const pendientes = useMemo(() => cotizacionesPendientes(), [cola.length]);
  const todasLasCotizaciones = [...pendientes, ...cotizaciones];

  const aprobarMutation = useMutation({
    mutationFn: (cotizacion) => aprobarCotizacionConExpediente(cotizacion),
    onSuccess: (expediente) => {
      queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
      queryClient.invalidateQueries({ queryKey: ['expedientes'] });
      navigate(`/Expedientes/${expediente.id}`);
    },
    onError: (error) => toast({
      variant: "destructive",
      title: "No se pudo aprobar la cotización",
      description: error.message || "Vuelve a intentarlo.",
    }),
  });

  const getClienteNombre = (clienteId) => {
    const cliente = clientes.find(c => c.id === clienteId);
    return cliente?.nombre_completo || 'N/A';
  };

  const getVehiculoInfo = (vehiculoId) => {
    const vehiculo = vehiculos.find(v => v.id === vehiculoId);
    return vehiculo ? `${vehiculo.marca} ${vehiculo.modelo} - ${vehiculo.placa}` : 'N/A';
  };

  const filteredCotizaciones = todasLasCotizaciones.filter(cotizacion => {
    const matchesSearch = 
      cotizacion.numero_cotizacion?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      getClienteNombre(cotizacion.cliente_id).toLowerCase().includes(searchTerm.toLowerCase()) ||
      getVehiculoInfo(cotizacion.vehiculo_id).toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesEstado = filterEstado === "all" || cotizacion.estado === filterEstado;

    // El historial muestra las versiones reemplazadas; por defecto solo las vigentes.
    const esVigente = cotizacion.vigente !== false;
    const matchesHistorial = mostrarHistorial ? true : esVigente;

    return matchesSearch && matchesEstado && matchesHistorial;
  });

  const handleNuevaVersion = (cotizacion) => {
    setSelectedCotizacion(null);
    setModoEdicionDirecta(false);
    setEditingCotizacion(cotizacion);
    setShowForm(true);
  };

  const handleEditarCotizacion = (cotizacion) => {
    setSelectedCotizacion(null);
    setModoEdicionDirecta(true);
    setEditingCotizacion(cotizacion);
    setShowForm(true);
  };

  const handleDescargar = async (cotizacion) => {
    setDescargandoId(cotizacion.id);
    try {
      await descargarCotizacionPDF(cotizacion);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "No se pudo descargar el PDF",
        description: error.message || "Vuelve a intentarlo.",
      });
    } finally {
      setDescargandoId(null);
    }
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingCotizacion(null);
    setModoEdicionDirecta(false);
  };

  const handleNuevaCotizacion = () => {
    setEditingCotizacion(null);
    setModoEdicionDirecta(false);
    setShowForm(true);
  };

  const handleAprobar = (cotizacion) => {
    if (window.confirm("¿Aprobar esta cotización y abrir su expediente?")) {
      aprobarMutation.mutate(cotizacion);
    }
  };

  const getEstadoBadge = (estado) => {
    const configs = {
      'Pendiente': { color: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: Clock },
      'Aprobada': { color: 'bg-green-100 text-green-800 border-green-200', icon: CheckCircle },
      'Rechazada': { color: 'bg-red-100 text-red-800 border-red-200', icon: XCircle },
      'Vencida': { color: 'bg-gray-100 text-gray-800 border-gray-200', icon: XCircle }
    };
    return configs[estado] || configs['Pendiente'];
  };

  // Los totales cuentan solo la versión vigente de cada cotización.
  const cotizacionesVigentes = todasLasCotizaciones.filter(c => c.vigente !== false);
  const estadisticas = {
    total: cotizacionesVigentes.length,
    pendientes: cotizacionesVigentes.filter(c => c.estado === 'Pendiente').length,
    aprobadas: cotizacionesVigentes.filter(c => c.estado === 'Aprobada').length,
    montoTotal: cotizacionesVigentes.reduce((sum, c) => sum + (c.total || 0), 0)
  };

  return (
    <div className="min-h-screen bg-[#F5F5F5] p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-br from-[#E31E24] to-[#B71C1C] rounded-xl shadow-lg">
              <FileText className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Cotizaciones</h1>
              <p className="text-sm text-gray-600 md:text-base">Gestiona cotizaciones y aprobaciones</p>
            </div>
          </div>
          <Button
            onClick={handleNuevaCotizacion}
            className="w-full md:w-auto bg-gradient-to-r from-[#E31E24] to-[#B71C1C] hover:from-[#B71C1C] hover:to-[#E31E24] text-white shadow-md hover:shadow-lg transition-all duration-300"
          >
            <Plus className="w-5 h-5 mr-2" />
            Nueva Cotización
          </Button>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          <Card className="border-0 shadow-md bg-gradient-to-br from-blue-50 to-white">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total</p>
                  <p className="text-xl md:text-3xl font-bold text-gray-900 break-words">{estadisticas.total}</p>
                </div>
                <FileText className="w-10 h-10 text-blue-500" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-md bg-gradient-to-br from-yellow-50 to-white">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Pendientes</p>
                  <p className="text-xl md:text-3xl font-bold text-gray-900 break-words">{estadisticas.pendientes}</p>
                </div>
                <Clock className="w-10 h-10 text-yellow-500" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-md bg-gradient-to-br from-green-50 to-white">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Aprobadas</p>
                  <p className="text-xl md:text-3xl font-bold text-gray-900 break-words">{estadisticas.aprobadas}</p>
                </div>
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-md bg-gradient-to-br from-red-50 to-white">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Monto Total</p>
                  <p className="text-lg md:text-2xl font-bold text-gray-900 break-words">${estadisticas.montoTotal.toFixed(2)}</p>
                </div>
                <FileText className="w-10 h-10 text-[#E31E24]" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="border-0 shadow-md">
            <CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <Input
                    placeholder="Buscar por número, cliente o vehículo..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 h-11 border-gray-200 focus:border-[#E31E24] transition-colors"
                  />
                </div>
                <Select value={filterEstado} onValueChange={setFilterEstado}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-[#E31E24]">
                    <SelectValue placeholder="Filtrar por estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los estados</SelectItem>
                    <SelectItem value="Pendiente">Pendiente</SelectItem>
                    <SelectItem value="Aprobada">Aprobada</SelectItem>
                    <SelectItem value="Rechazada">Rechazada</SelectItem>
                    <SelectItem value="Vencida">Vencida</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMostrarHistorial(v => !v)}
                  className={
                    mostrarHistorial
                      ? "h-11 border-[#E31E24] bg-red-50 text-[#E31E24] hover:bg-red-100 hover:text-[#B71C1C]"
                      : "h-11 border-gray-200 text-gray-700 hover:border-[#E31E24] hover:text-[#E31E24]"
                  }
                >
                  <History className="mr-2 h-4 w-4" />
                  {mostrarHistorial ? "Ocultar historial" : "Ver historial"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Cotizaciones List */}
        <AnimatePresence mode="wait">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[...Array(4)].map((_, i) => (
                <Card key={i} className="border-0 shadow-md animate-pulse">
                  <CardContent className="p-6">
                    <div className="h-32 bg-gray-200 rounded"></div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : filteredCotizaciones.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredCotizaciones.map((cotizacion, index) => {
                const estadoBadge = getEstadoBadge(cotizacion.estado);
                const EstadoIcon = estadoBadge.icon;
                
                return (
                  <motion.div
                    key={cotizacion.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    whileHover={{ y: -4 }}
                  >
                    <Card className="border-0 shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden">
                      <div className="h-2 bg-gradient-to-r from-[#E31E24] to-[#B71C1C]"></div>
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between gap-2 mb-4">
                          <div className="min-w-0">
                            <h3 className="font-bold text-lg text-gray-900 break-words">
                              {numeroCotizacion(cotizacion)}
                            </h3>
                            <p className="text-sm text-gray-600">
                              {new Date(cotizacion.created_date).toLocaleDateString("es-SV", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/El_Salvador" })}
                              {Number(cotizacion.version) > 1 ? ` · v${cotizacion.version}` : ""}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            {cotizacion._pendiente ? (
                              <Badge className="bg-blue-100 text-blue-800 border border-blue-200 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                Sin enviar
                              </Badge>
                            ) : (
                              <Badge className={`${estadoBadge.color} border flex items-center gap-1`}>
                                <EstadoIcon className="w-3 h-3" />
                                {cotizacion.estado}
                              </Badge>
                            )}
                            {cotizacion.vigente === false && (
                              <Badge className="bg-gray-100 text-gray-700 border border-gray-200 flex items-center gap-1">
                                <History className="w-3 h-3" />
                                Reemplazada
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="space-y-3 mb-4">
                          <div className="p-3 bg-gray-50 rounded-lg">
                            <p className="text-xs text-gray-600">Cliente</p>
                            <p className="font-semibold text-gray-900">
                              {getClienteNombre(cotizacion.cliente_id)}
                            </p>
                          </div>

                          <div className="p-3 bg-gray-50 rounded-lg">
                            <p className="text-xs text-gray-600">Vehículo</p>
                            <p className="font-semibold text-gray-900">
                              {getVehiculoInfo(cotizacion.vehiculo_id)}
                            </p>
                          </div>

                          <div className="flex items-center justify-between p-3 bg-gradient-to-r from-green-50 to-green-100 rounded-lg">
                            <span className="text-sm font-medium text-gray-700">Total</span>
                            <span className="text-xl font-bold text-green-700">
                              ${cotizacion.total?.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedCotizacion(cotizacion)}
                            className="flex-1 border-gray-200 hover:border-blue-500 hover:text-blue-600 transition-colors"
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            Ver
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            disabled={cotizacion._pendiente || descargandoId === cotizacion.id}
                            onClick={() => handleDescargar(cotizacion)}
                            title="Descargar PDF"
                            className="border-gray-200 hover:border-[#E31E24] hover:text-[#E31E24] transition-colors"
                          >
                            {descargandoId === cotizacion.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            disabled={cotizacion._pendiente}
                            onClick={() => setCotizacionParaCorreo(cotizacion)}
                            title={cotizacion._pendiente ? "Primero se sincroniza la cotización" : "Enviar por correo"}
                            className="border-gray-200 hover:border-[#E31E24] hover:text-[#E31E24] transition-colors"
                          >
                            <Mail className="w-4 h-4" />
                          </Button>

                          {cotizacion.vigente !== false && !cotizacion._pendiente && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleNuevaVersion(cotizacion)}
                              title="Crear una versión nueva (la actual queda en el historial)"
                              className="border-gray-200 hover:border-[#E31E24] hover:text-[#E31E24] transition-colors"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </Button>
                          )}

                          {cotizacion.estado === 'Pendiente' && !cotizacion._pendiente && cotizacion.vigente !== false && (
                            <Button
                              size="sm"
                              onClick={() => handleAprobar(cotizacion)}
                              disabled={aprobarMutation.isPending}
                              title="Aprobar cotización"
                              aria-label="Aprobar cotización"
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <Card className="border-0 shadow-md">
              <CardContent className="p-12 text-center">
                <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No se encontraron cotizaciones</h3>
                <p className="text-gray-600 mb-6">
                  {searchTerm || filterEstado !== "all" 
                    ? 'Intenta con otros filtros' 
                    : 'Comienza creando tu primera cotización'}
                </p>
                {!searchTerm && filterEstado === "all" && (
                  <Button
                    onClick={handleNuevaCotizacion}
                    className="bg-gradient-to-r from-[#E31E24] to-[#B71C1C] text-white"
                  >
                    <Plus className="w-5 h-5 mr-2" />
                    Crear Primera Cotización
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </AnimatePresence>
      </div>

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={(open) => open ? setShowForm(true) : handleCloseForm()}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">
              {modoEdicionDirecta
                ? `Editar ${numeroCotizacion(editingCotizacion)}`
                : editingCotizacion ? `Nueva versión de ${numeroCotizacion(editingCotizacion)}` : 'Nueva Cotización'}
            </DialogTitle>
          </DialogHeader>
          <CotizacionForm cotizacion={editingCotizacion} modoEdicionDirecta={modoEdicionDirecta} onClose={handleCloseForm} />
        </DialogContent>
      </Dialog>

      {/* Detalle Dialog */}
      <Dialog open={!!selectedCotizacion} onOpenChange={() => setSelectedCotizacion(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">Detalle de Cotización</DialogTitle>
          </DialogHeader>
          {selectedCotizacion && (
            <CotizacionDetalle
              cotizacion={selectedCotizacion}
              onNuevaVersion={handleNuevaVersion}
              onEditar={handleEditarCotizacion}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Enviar por correo desde la lista */}
      <EnviarDocumentoDialog
        open={!!cotizacionParaCorreo}
        onClose={() => setCotizacionParaCorreo(null)}
        tipo="Cotización"
        numero={cotizacionParaCorreo ? numeroCotizacion(cotizacionParaCorreo) : ""}
        funcion="enviarCotizacionPDF"
        cliente={clientes.find(c => c.id === cotizacionParaCorreo?.cliente_id)}
        construirPayload={(correo) => payloadCotizacion(
          cotizacionParaCorreo,
          clientes.find(c => c.id === cotizacionParaCorreo?.cliente_id),
          vehiculos.find(v => v.id === cotizacionParaCorreo?.vehiculo_id),
          correo
        )}
        onCorreoGuardado={(correo) => {
          const clienteActual = clientes.find(c => c.id === cotizacionParaCorreo?.cliente_id);
          if (!clienteActual) return null;
          return base44.entities.Cliente.update(clienteActual.id, { email: correo });
        }}
      />
    </div>
  );
}