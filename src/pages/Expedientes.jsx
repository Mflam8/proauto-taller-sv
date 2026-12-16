import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, FolderOpen, Car, User, Clock, AlertCircle } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import ExpedienteForm from "@/components/expedientes/ExpedienteForm";
import { esTecnico } from "@/lib/permissions";
import RecibirCarroVistaPrevia from "@/components/tecnico/RecibirCarroVistaPrevia";
import { cargarConCache } from "@/lib/offline";

const ESTADOS = [
  "Todos", "Recibido", "En Diagnóstico", "Esperando Aprobación", "Aprobado",
  "En Reparación", "Esperando Repuesto", "En Pintura", "En Lavado",
  "Listo para Entrega", "Entregado", "Cerrado", "Cancelado"
];

const estadoColor = {
  "Recibido": "bg-gray-100 text-gray-800",
  "En Diagnóstico": "bg-blue-100 text-blue-800",
  "Esperando Aprobación": "bg-yellow-100 text-yellow-800",
  "Aprobado": "bg-green-100 text-green-800",
  "En Reparación": "bg-orange-100 text-orange-800",
  "Esperando Repuesto": "bg-red-100 text-red-800",
  "En Pintura": "bg-purple-100 text-purple-800",
  "En Lavado": "bg-cyan-100 text-cyan-800",
  "Listo para Entrega": "bg-emerald-100 text-emerald-800",
  "Entregado": "bg-teal-100 text-teal-800",
  "Cerrado": "bg-gray-200 text-gray-600",
  "Cancelado": "bg-red-200 text-red-700",
};

export default function Expedientes() {
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const { data: user } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const vistaTecnico = esTecnico(user);
  const filtroActual = filtroEstado || (vistaTecnico ? "Recibido" : "Todos");
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: expedientes = [], isLoading } = useQuery({
    queryKey: ["expedientes"],
    queryFn: () => cargarConCache("expedientes", () => base44.entities.Expediente.list("-created_date")),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ["clientes"],
    queryFn: () => cargarConCache("clientes", () =>
      base44.entities.Cliente.filter({}, "nombre_completo", 2000)
    ),
  });

  const { data: vehiculos = [] } = useQuery({
    queryKey: ["vehiculos"],
    queryFn: () => cargarConCache("vehiculos", () =>
      base44.entities.Vehiculo.filter({}, "-created_date", 2000)
    ),
  });


  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c]));
  const vehiculoMap = Object.fromEntries(vehiculos.map(v => [v.id, v]));

  const filtered = expedientes.filter(exp => {
    const cliente = clienteMap[exp.cliente_id];
    const vehiculo = vehiculoMap[exp.vehiculo_id];
    const matchSearch =
      exp.numero_expediente?.toLowerCase().includes(search.toLowerCase()) ||
      cliente?.nombre_completo?.toLowerCase().includes(search.toLowerCase()) ||
      vehiculo?.placa?.toLowerCase().includes(search.toLowerCase()) ||
      vehiculo?.marca?.toLowerCase().includes(search.toLowerCase());
    const matchEstado = filtroActual === "Todos" || exp.estado_interno === filtroActual;
    return matchSearch && matchEstado;
  });

  // Stats
  const activos = expedientes.filter(e => !["Cerrado", "Cancelado", "Entregado"].includes(e.estado_interno)).length;
  const listos = expedientes.filter(e => e.estado_interno === "Listo para Entrega").length;

  return (
    <div className="mx-auto w-full max-w-7xl px-3 py-4 pb-10 sm:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Expedientes</h1>
          <p className="text-gray-500 text-sm">{activos} activos · {listos} listos para entrega</p>
        </div>
        {!vistaTecnico && (
          <Button onClick={() => setShowForm(true)} className="min-h-11 w-full gap-2 bg-[#E31E24] hover:bg-[#B71C1C] sm:w-auto">
            <Plus className="w-4 h-4" /> Nuevo Expediente
          </Button>
        )}
      </div>

      <div className="mb-4"><RecibirCarroVistaPrevia /></div>

      {/* Alertas */}
      {listos > 0 && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 mb-4 text-sm font-medium">
          <AlertCircle className="w-4 h-4" />
          {listos} vehículo(s) listo(s) para entrega
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input placeholder="Buscar por expediente, cliente, placa..." className="h-11 pl-9 text-base sm:text-sm" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      {/* Filtros de estado: selector cómodo en móvil y accesos directos en pantallas grandes */}
      <div className="mb-5">
        <div className="sm:hidden">
          <Select value={filtroActual} onValueChange={setFiltroEstado}>
            <SelectTrigger className="h-11 w-full bg-white">
              <SelectValue placeholder="Filtrar por estado" />
            </SelectTrigger>
            <SelectContent>
              {ESTADOS.map(estado => (
                <SelectItem key={estado} value={estado}>
                  {estado}{estado !== "Todos" ? ` (${expedientes.filter(e => e.estado_interno === estado).length})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="hidden flex-wrap gap-2 sm:flex">
          {ESTADOS.map(estado => (
            <button
              key={estado}
              onClick={() => setFiltroEstado(estado)}
              className={`min-h-10 rounded-full px-3.5 text-xs font-medium transition-all ${filtroActual === estado ? "bg-[#E31E24] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {estado}
              {estado !== "Todos" && (
                <span className="ml-1">({expedientes.filter(e => e.estado_interno === estado).length})</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Lista */}
      <div className="space-y-3">
        {isLoading && <p className="text-gray-400 text-center py-8">Cargando...</p>}
        {filtered.map((exp, i) => {
          const cliente = clienteMap[exp.cliente_id];
          const vehiculo = vehiculoMap[exp.vehiculo_id];
          return (
            <motion.div
              key={exp.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              onClick={() => navigate(`/Expedientes/${exp.id}`)}
              className="flex min-w-0 cursor-pointer flex-col gap-3 rounded-xl border bg-white p-3 transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:p-4"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[#E31E24]/10">
                  <FolderOpen className="h-5 w-5 text-[#E31E24]" />
                </div>
                <div className="min-w-0">
                  <p className="break-words font-semibold text-gray-900">{exp.numero_expediente || `EXP-${exp.id?.slice(-6)?.toUpperCase()}`}</p>
                  <p className="break-words text-sm text-gray-500">{exp.motivo_visita}</p>
                </div>
              </div>
              <div className="flex min-w-0 items-center gap-2 break-words text-sm text-gray-600">
                <User className="w-3 h-3" />
                {cliente?.nombre_completo || "—"}
              </div>
              <div className="flex min-w-0 items-center gap-2 break-words text-sm text-gray-600">
                <Car className="w-3 h-3" />
                {vehiculo ? `${vehiculo.marca} ${vehiculo.modelo} · ${vehiculo.placa}` : "Servicio sin vehículo"}
              </div>
              {exp.fecha_ingreso && (
                <div className="flex items-center gap-1 text-xs text-gray-400">
                  <Clock className="w-3 h-3" />
                  {format(new Date(exp.fecha_ingreso), "dd MMM yyyy", { locale: es })}
                </div>
              )}
              <Badge className={`max-w-full whitespace-normal break-words self-start text-left ${estadoColor[exp.estado_interno] || "bg-gray-100 text-gray-800"}`}>
                {exp.estado_interno}
              </Badge>
            </motion.div>
          );
        })}
        {!isLoading && filtered.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            <FolderOpen className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No se encontraron expedientes</p>
          </div>
        )}
      </div>

      {/* Modal nuevo expediente */}
      <ExpedienteForm
        open={showForm}
        onClose={() => setShowForm(false)}
        clientes={clientes}
        vehiculos={vehiculos}
        onSave={() => { qc.invalidateQueries(["expedientes"]); setShowForm(false); }}
      />
    </div>
  );
}