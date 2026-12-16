import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { AlertTriangle, Search, Wrench } from "lucide-react";
import TarjetaExpedienteTecnico from "@/components/tecnico/TarjetaExpedienteTecnico";

import RecibirCarroVistaPrevia from "@/components/tecnico/RecibirCarroVistaPrevia";

const FILTROS = [
  { id: "activos", label: "Por hacer" },
  { id: "todos", label: "Todos" },
];

const ORDEN_ESTADO = { "En Proceso": 0, "Pendiente": 1, "Completado": 2 };

export default function MisTrabajos() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [filtro, setFiltro] = useState("activos");
  const [busqueda, setBusqueda] = useState("");
  const [guardando, setGuardando] = useState(null);
  const [error, setError] = useState(null);

  const { data: user } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const empleadoId = user?.empleado_id;

  const { data: trabajos = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["mis-trabajos", empleadoId],
    queryFn: () => base44.entities.TrabajoExpediente.filter({ tecnico_id: empleadoId }),
    enabled: !!empleadoId,
  });

  const { data: expedientes = [], isLoading: cargandoExpedientes, isError: errorExpedientes, refetch: recargarExpedientes } = useQuery({
    queryKey: ["expedientes-tecnico"],
    queryFn: () => base44.entities.Expediente.list(),
    enabled: !!empleadoId,
  });

  const { data: vehiculos = [], isLoading: cargandoVehiculos, isError: errorVehiculos, refetch: recargarVehiculos } = useQuery({
    queryKey: ["vehiculos-tecnico"],
    queryFn: () => base44.entities.Vehiculo.list(),
    enabled: !!empleadoId,
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ["clientes-tecnico"],
    queryFn: () => base44.entities.Cliente.list(),
    enabled: !!empleadoId,
  });

  const grupos = useMemo(() => {
    const expMap = Object.fromEntries(expedientes.map((e) => [e.id, e]));
    const vehMap = Object.fromEntries(vehiculos.map((v) => [v.id, v]));
    const cliMap = Object.fromEntries(clientes.map((c) => [c.id, c]));
    const porExpediente = new Map();

    trabajos.forEach((t) => {
      const exp = expMap[t.expediente_id];
      if (!exp) return;
      if (!porExpediente.has(t.expediente_id)) {
        porExpediente.set(t.expediente_id, {
          expediente: exp,
          vehiculo: vehMap[exp.vehiculo_id],
          cliente: cliMap[exp.cliente_id],
          items: [],
        });
      }
      porExpediente.get(t.expediente_id).items.push(t);
    });

    return Array.from(porExpediente.values())
      .map((g) => {
        const items = [...g.items].sort((a, b) => {
          const diff = (ORDEN_ESTADO[a.estado] ?? 3) - (ORDEN_ESTADO[b.estado] ?? 3);
          return diff !== 0 ? diff : String(a.descripcion || "").localeCompare(String(b.descripcion || ""));
        });
        return { ...g, items, activos: items.filter((i) => i.estado !== "Completado").length };
      })
      .sort((a, b) => {
        const diff = b.activos - a.activos;
        if (diff !== 0) return diff;
        return String(a.expediente.numero_expediente || "").localeCompare(String(b.expediente.numero_expediente || ""));
      });
  }, [trabajos, expedientes, vehiculos, clientes]);

  const totalActivos = trabajos.filter((t) => t.estado !== "Completado").length;
  const totalEnProceso = trabajos.filter((t) => t.estado === "En Proceso").length;
  const normalizar = (valor) => String(valor || "").toUpperCase().replace(/[\s-]/g, "");
  const termino = normalizar(busqueda);
  const visibles = grupos.filter(({ activos, vehiculo, expediente }) =>
    (filtro === "todos" || activos > 0) && (!termino || [
      vehiculo?.placa, vehiculo?.marca, vehiculo?.modelo, expediente.numero_expediente,
    ].some((valor) => normalizar(valor).includes(termino)))
  );
  const cargando = isLoading || cargandoExpedientes || cargandoVehiculos;
  const errorLista = isError || errorExpedientes || errorVehiculos;

  const cambiarEstado = async (trabajo, estado) => {
    setGuardando(trabajo.id);
    setError(null);
    try {
      await base44.entities.TrabajoExpediente.update(trabajo.id, { estado });
      qc.invalidateQueries({ queryKey: ["mis-trabajos"] });
      qc.invalidateQueries({ queryKey: ["trabajos"] });
      qc.invalidateQueries({ queryKey: ["expediente"] });
    } catch (e) {
      setError(e.message || "No se pudo actualizar el trabajo.");
    } finally {
      setGuardando(null);
    }
  };

  if (!user) {
    return <div className="p-6 text-sm text-gray-400">Cargando tus trabajos…</div>;
  }

  if (!empleadoId) {
    return (
      <div className="p-6 text-center text-sm text-gray-500">
        Tu cuenta no está vinculada a una ficha de empleado. Pide a gerencia que la vincule para ver tus trabajos.
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-3 pb-8 pt-4 sm:px-6">
      <header className="rounded-3xl bg-gray-950 p-5 text-white shadow-sm sm:p-7">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-red-200">
          <Wrench className="h-4 w-4" aria-hidden="true" /> PROAUTO TALLER
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Mis trabajos</h1>
        <p className="mt-1 text-sm text-gray-300">Buscá el carro por placa y marcá el avance de tu tarea.</p>
        {!cargando && !errorLista && (
          <p className="mt-4 flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-white/10 px-3 py-1.5">{totalActivos} por hacer</span>
            <span className="rounded-full bg-red-900 px-3 py-1.5">{totalEnProceso} en proceso</span>
          </p>
        )}
      </header>

      <RecibirCarroVistaPrevia />

      <div className="space-y-3">
        <label className="relative block">
          <span className="sr-only">Buscar carro por placa o expediente</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" aria-hidden="true" />
          <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por placa o expediente"
            className="min-h-12 w-full rounded-2xl border border-gray-300 bg-white pl-12 pr-3 text-base text-gray-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-700" />
        </label>
        <div className="flex flex-wrap gap-2" aria-label="Filtrar trabajos">
          {FILTROS.map((f) => (
            <button key={f.id} type="button" onClick={() => setFiltro(f.id)}
              aria-pressed={filtro === f.id}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-700 ${filtro === f.id ? "bg-gray-950 text-white" : "border border-gray-300 bg-white text-gray-700"}`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {cargando && <p role="status" className="py-10 text-center text-sm text-gray-600">Cargando tus trabajos…</p>}
      {errorLista && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900">
          <p>No pudimos cargar todos tus trabajos.</p>
          <button type="button" className="mt-2 min-h-11 rounded-xl bg-red-800 px-4 font-semibold text-white"
            onClick={() => { refetch(); recargarExpedientes(); recargarVehiculos(); }}>Volver a intentar</button>
        </div>
      )}
      {!cargando && !errorLista && visibles.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-7 text-center text-gray-700">
          <p className="font-semibold">{termino ? "No encontramos ese carro" : filtro === "activos" ? "No tenés trabajos por hacer" : "Todavía no tenés trabajos asignados"}</p>
          <p className="mt-1 text-sm">{termino ? "Revisá la placa o elegí Todos." : "Las tareas que te asigne el jefe de taller aparecerán aquí."}</p>
        </div>
      )}

      <div className="grid items-start gap-3 md:grid-cols-2">
        {visibles.map((grupo) => (
          <TarjetaExpedienteTecnico
            key={grupo.expediente.id}
            grupo={grupo}
            guardando={guardando}
            onEstado={cambiarEstado}
            onOpen={() => navigate(`/Expedientes/${grupo.expediente.id}`)}
          />
        ))}
      </div>
    </div>
  );
}