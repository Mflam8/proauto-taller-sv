import React from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

/**
 * ServicioItem — una línea de la cotización que se puede modificar libremente:
 * nombre, descripción y precio, venga del catálogo o escrita a mano.
 */
export default function ServicioItem({ servicio, index, onChange, onRemove }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 sm:p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 space-y-2">
          <Input
            value={servicio.nombre || ""}
            onChange={(e) => onChange(index, { nombre: e.target.value })}
            placeholder="Nombre del servicio"
            className="h-10 border-gray-300 bg-white font-semibold focus:border-[#E31E24]"
          />
          <Textarea
            value={servicio.descripcion || ""}
            onChange={(e) => onChange(index, { descripcion: e.target.value })}
            placeholder="Descripción (opcional)"
            rows={2}
            className="resize-none border-gray-300 bg-white text-sm focus:border-[#E31E24]"
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onRemove(index)}
          className="shrink-0 text-red-600 hover:bg-red-50 hover:text-red-700"
          aria-label="Quitar servicio"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs text-gray-500">
          {servicio.servicio_id ? "Del catálogo" : "Personalizado"}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-600">Precio $</span>
          <Input
            type="number"
            inputMode="decimal"
            value={servicio.precio}
            onChange={(e) => onChange(index, { precio: e.target.value })}
            className="h-10 w-28 text-right font-semibold"
            step="0.01"
            min="0"
          />
        </div>
      </div>
    </div>
  );
}