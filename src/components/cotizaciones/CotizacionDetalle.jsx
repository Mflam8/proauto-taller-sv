import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { User, Car, FileText, Calendar, CheckCircle, XCircle, Mail, Download, Loader2, RefreshCw, History, ExternalLink, Pencil } from "lucide-react";
import { revisarEdicionCotizacion } from "@/lib/cotizacionEditable";
import EnviarDocumentoDialog from "@/components/correo/EnviarDocumentoDialog";
import { payloadCotizacion, numeroCotizacion } from "@/lib/documentosCorreo";
import { cargarConCache } from "@/lib/offline";
import { descargarCotizacionPDF } from "@/lib/descargarPdf";
import { useToast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import { aprobarCotizacionConExpediente } from "@/lib/aprobarCotizacion";

export default function CotizacionDetalle({ cotizacion, onNuevaVersion, onEditar }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [showEnviar, setShowEnviar] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const [archivandoDrive, setArchivandoDrive] = useState(false);
  const [driveLink, setDriveLink] = useState(cotizacion.drive_web_view_link || "");

  const handleDescargar = async () => {
    setDescargando(true);
    try {
      await descargarCotizacionPDF(cotizacion);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "No se pudo descargar el PDF",
        description: error.message || "Vuelve a intentarlo.",
      });
    } finally {
      setDescargando(false);
    }
  };

  const handleArchivarDrive = async (refresh = false) => {
    setArchivandoDrive(true);
    try {
      const resultado = await base44.functions.invoke("archivarCotizacionDrive", {
        cotizacion_id: cotizacion.id,
        refresh,
      });
      const link = resultado.data?.drive_web_view_link;
      if (resultado.data?.error || !link) throw new Error(resultado.data?.error || "Drive no devolvió el enlace del PDF.");
      setDriveLink(link);
      queryClient.invalidateQueries({ queryKey: ["cotizaciones"] });
      toast({
        title: refresh ? "PDF actualizado en Drive" : "PDF guardado en Drive",
        description: "Ya puedes abrirlo desde esta cotización.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: refresh ? "No se pudo actualizar el PDF en Drive" : "No se pudo guardar en Drive",
        description: error?.response?.data?.error || error.message || "Vuelve a intentarlo.",
      });
    } finally {
      setArchivandoDrive(false);
    }
  };

  const { data: cliente } = useQuery({
    queryKey: ['cliente', cotizacion.cliente_id],
    queryFn: async () => {
      const clientes = await cargarConCache('clientes', () =>
        base44.entities.Cliente.filter({}, 'nombre_completo', 2000)
      );
      return clientes.find(c => c.id === cotizacion.cliente_id);
    },
  });

  const { data: vehiculo } = useQuery({
    queryKey: ['vehiculo', cotizacion.vehiculo_id],
    queryFn: async () => {
      const vehiculos = await cargarConCache('vehiculos', () =>
        base44.entities.Vehiculo.filter({}, '-created_date', 2000)
      );
      return vehiculos.find(v => v.id === cotizacion.vehiculo_id);
    },
  });

  const { data: revisionEdicion, isLoading: verificandoEdicion } = useQuery({
    queryKey: ["cotizacion-edicion", cotizacion.id],
    queryFn: () => revisarEdicionCotizacion(cotizacion.id),
    enabled: cotizacion.estado === "Pendiente" && cotizacion.vigente !== false,
  });

  const aprobarMutation = useMutation({
    mutationFn: () => aprobarCotizacionConExpediente(cotizacion),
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

  const rechazarMutation = useMutation({
    mutationFn: () => base44.entities.Cotizacion.update(cotizacion.id, {
      estado: 'Rechazada'
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    },
  });

  const handleAprobar = () => {
    if (window.confirm("¿Aprobar esta cotización y abrir su expediente?")) {
      aprobarMutation.mutate();
    }
  };

  const handleRechazar = () => {
    if (window.confirm('¿Está seguro de rechazar esta cotización?')) {
      rechazarMutation.mutate();
    }
  };

  const getEstadoColor = (estado) => {
    const colors = {
      'Pendiente': 'bg-yellow-100 text-yellow-800',
      'Aprobada': 'bg-green-100 text-green-800',
      'Rechazada': 'bg-red-100 text-red-800',
      'Vencida': 'bg-gray-100 text-gray-800'
    };
    return colors[estado] || colors['Pendiente'];
  };

  return (
    <div className="space-y-6">
      {/* Header con Estado */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
            {numeroCotizacion(cotizacion)}
          </h2>
          <p className="text-gray-600">
            Creada: {new Date(cotizacion.created_date).toLocaleDateString("es-SV", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/El_Salvador" })}
            {Number(cotizacion.version) > 1 ? ` · Versión ${cotizacion.version}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={`${getEstadoColor(cotizacion.estado)} text-base px-3 py-1.5`}>
            {cotizacion.estado}
          </Badge>
          <Button
            onClick={handleDescargar}
            disabled={descargando || cotizacion._pendiente}
            variant="outline"
            className="gap-2 border-gray-300"
          >
            {descargando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Descargar PDF
          </Button>
          {driveLink ? (
            <>
              <Button asChild variant="outline" className="gap-2 border-gray-300">
                <a href={driveLink} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-4 h-4" /> Abrir en Drive
                </a>
              </Button>
              <Button onClick={() => handleArchivarDrive(true)} disabled={archivandoDrive} variant="outline" className="gap-2 border-gray-300">
                {archivandoDrive ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                Actualizar PDF
              </Button>
            </>
          ) : !cotizacion._pendiente ? (
            <Button onClick={handleArchivarDrive} disabled={archivandoDrive} variant="outline" className="gap-2 border-gray-300">
              {archivandoDrive ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              Guardar en Drive
            </Button>
          ) : null}
          {onEditar && cotizacion.estado === "Pendiente" && cotizacion.vigente !== false && verificandoEdicion ? (
            <Button disabled variant="outline" className="gap-2 border-gray-300">
              <Loader2 className="w-4 h-4 animate-spin" /> Verificando factura
            </Button>
          ) : cotizacion.estado === "Pendiente" && cotizacion.vigente !== false && revisionEdicion?.editable && onEditar ? (
            <Button onClick={() => onEditar(cotizacion)} variant="outline" className="gap-2 border-gray-300">
              <Pencil className="w-4 h-4" /> Editar cotización
            </Button>
          ) : onNuevaVersion && cotizacion.vigente !== false ? (
            <Button onClick={() => onNuevaVersion(cotizacion)} variant="outline" className="gap-2 border-gray-300">
              <RefreshCw className="w-4 h-4" /> Nueva versión
            </Button>
          ) : null}
          <Button
            onClick={() => setShowEnviar(true)}
            disabled={cotizacion._pendiente}
            className="bg-gradient-to-r from-[#E31E24] to-[#B71C1C] text-white gap-2"
          >
            <Mail className="w-4 h-4" />
            Enviar por correo
          </Button>
        </div>
      </div>

      {cotizacion.vigente === false && (
        <div className="flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
          <History className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Esta versión fue reemplazada por una más reciente y se conserva como historial.</p>
        </div>
      )}

      {/* Información del Cliente y Vehículo */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-0 shadow-md">
          <CardHeader className="bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-t-lg">
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="w-5 h-5" />
              Cliente
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {cliente && (
              <div className="space-y-2">
                <p className="font-bold text-lg text-gray-900">{cliente.nombre_completo}</p>
                {cliente.telefono && <p className="text-gray-600">📞 {cliente.telefono}</p>}
                {cliente.email && <p className="text-gray-600">📧 {cliente.email}</p>}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-md">
          <CardHeader className="bg-gradient-to-r from-green-500 to-green-600 text-white rounded-t-lg">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Car className="w-5 h-5" />
              Vehículo
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {vehiculo && (
              <div className="space-y-2">
                <p className="font-bold text-lg text-gray-900">
                  {vehiculo.marca} {vehiculo.modelo}
                </p>
                <p className="text-gray-600">Placa: {vehiculo.placa}</p>
                <p className="text-gray-600">Año: {vehiculo.anio}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Servicios */}
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Servicios Cotizados
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {cotizacion.servicios?.map((servicio, index) => (
              <div key={index} className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <p className="font-semibold text-gray-900">{servicio.nombre}</p>
                  {servicio.descripcion && (
                    <p className="text-sm text-gray-600 mt-1">{servicio.descripcion}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-bold text-lg text-gray-900">${servicio.precio?.toFixed(2)}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Totales */}
      <Card className="border-0 shadow-lg bg-gradient-to-br from-gray-50 to-white">
        <CardContent className="p-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-lg">
              <span className="text-gray-700">Subtotal:</span>
              <span className="font-semibold text-gray-900">
                ${cotizacion.subtotal?.toFixed(2)}
              </span>
            </div>

            {cotizacion.descuento > 0 && (
              <div className="flex items-center justify-between text-lg">
                <span className="text-gray-700">Descuento:</span>
                <span className="font-semibold text-red-600">
                  -${cotizacion.descuento?.toFixed(2)}
                </span>
              </div>
            )}

            <div className="border-t pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xl font-bold text-gray-900">Total:</span>
                <span className="text-4xl font-bold text-[#E31E24]">
                  ${cotizacion.total?.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Información Adicional */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-0 shadow-md">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-3">
              <Calendar className="w-5 h-5 text-gray-400" />
              <span className="font-semibold text-gray-900">Vigencia</span>
            </div>
            <p className="text-gray-600">{cotizacion.vigencia_dias || 15} días</p>
          </CardContent>
        </Card>

        {cotizacion.fecha_aprobacion && (
          <Card className="border-0 shadow-md bg-green-50">
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-3">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-gray-900">Aprobación</span>
              </div>
              <p className="text-gray-600">
                {new Date(cotizacion.fecha_aprobacion).toLocaleDateString("es-SV", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/El_Salvador" })}
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Notas */}
      {cotizacion.notas && (
        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle>Notas</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700">{cotizacion.notas}</p>
          </CardContent>
        </Card>
      )}

      {/* Acciones */}
      {cotizacion.estado === 'Pendiente' && cotizacion.vigente !== false && (
        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:gap-3">
          <Button
            onClick={handleAprobar}
            className="flex-1 bg-green-600 hover:bg-green-700 text-white"
            disabled={aprobarMutation.isPending}
          >
            <CheckCircle className="w-5 h-5 mr-2" />
            Aprobar cotización
          </Button>
          <Button
            onClick={handleRechazar}
            variant="outline"
            className="flex-1 border-red-500 text-red-600 hover:bg-red-50"
            disabled={rechazarMutation.isPending}
          >
            <XCircle className="w-5 h-5 mr-2" />
            Rechazar
          </Button>
        </div>
      )}

      <EnviarDocumentoDialog
        open={showEnviar}
        onClose={() => setShowEnviar(false)}
        tipo="Cotización"
        numero={numeroCotizacion(cotizacion)}
        funcion="enviarCotizacionPDF"
        cliente={cliente}
        construirPayload={(correo) => payloadCotizacion(cotizacion, cliente, vehiculo, correo)}
        onCorreoGuardado={(correo) => (cliente ? base44.entities.Cliente.update(cliente.id, { email: correo }) : null)}
      />
    </div>
  );
}