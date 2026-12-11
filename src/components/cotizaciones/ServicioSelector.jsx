import React, { useState } from "react";
import { ChevronsUpDown, Plus, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";

// Búsqueda por nombre sin importar mayúsculas ni tildes.
const normalizar = (texto) =>
  (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/**
 * ServicioSelector — busca servicios del catálogo o escribe uno nuevo.
 * Siempre entrega una línea editable (nombre, descripción y precio).
 */
export default function ServicioSelector({ servicios = [], onSelect }) {
  const [open, setOpen] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const lista = [...servicios].sort((a, b) =>
    (a.nombre || "").localeCompare(b.nombre || "", "es", { sensitivity: "base" })
  );
  const texto = busqueda.trim();
  const coincidencias = texto
    ? lista.filter((s) => normalizar(s.nombre).includes(normalizar(texto)))
    : lista;

  const elegir = (linea) => {
    onSelect(linea);
    setOpen(false);
    setBusqueda("");
  };

  return (
    <Popover
      open={open}
      onOpenChange={(valor) => {
        setOpen(valor);
        if (!valor) setBusqueda("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 transition-colors hover:border-[#E31E24] sm:w-72"
        >
          <span className="flex items-center gap-1.5">
            <Plus className="h-4 w-4" /> Agregar servicio
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[280px] p-0" align="end">
        <Command shouldFilter={false}>
          <div className="flex items-center border-b px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <CommandInput
              value={busqueda}
              onValueChange={setBusqueda}
              placeholder="Buscar o escribir un servicio..."
              className="h-9"
            />
          </div>
          <CommandList className="max-h-64 overflow-auto">
            {texto && (
              <CommandGroup heading="Servicio nuevo">
                <CommandItem
                  value="__personalizado__"
                  onSelect={() =>
                    elegir({ servicio_id: "", nombre: texto, descripcion: "", precio: 0 })
                  }
                  className="cursor-pointer"
                >
                  <Plus className="mr-2 h-4 w-4 text-[#E31E24]" />
                  <span className="flex-1 truncate">Usar «{texto}»</span>
                </CommandItem>
              </CommandGroup>
            )}

            <CommandGroup heading="Servicios del catálogo">
              {coincidencias.map((servicio) => (
                <CommandItem
                  key={servicio.id}
                  value={servicio.id}
                  onSelect={() =>
                    elegir({
                      servicio_id: servicio.id,
                      nombre: servicio.nombre,
                      descripcion: servicio.descripcion || "",
                      precio: Number(servicio.precio_base) || 0,
                    })
                  }
                  className="cursor-pointer"
                >
                  <span className="flex-1 truncate">{servicio.nombre}</span>
                  <span className="ml-2 shrink-0 text-xs text-gray-400">
                    ${Number(servicio.precio_base) || 0}
                  </span>
                </CommandItem>
              ))}
              {!coincidencias.length && (
                <p className="px-2 py-3 text-sm text-gray-500">
                  {texto ? "Sin coincidencias. Usa el texto de arriba." : "Aún no hay servicios creados."}
                </p>
              )}
            </CommandGroup>
          </CommandList>
          <div className="border-t p-1">
            <button
              type="button"
              onClick={() => elegir({ servicio_id: "", nombre: "", descripcion: "", precio: 0 })}
              className={cn(
                "w-full rounded px-2 py-2 text-left text-sm text-gray-700 hover:bg-gray-100"
              )}
            >
              + Línea en blanco
            </button>
          </div>
        </Command>
      </PopoverContent>
    </Popover>
  );
}