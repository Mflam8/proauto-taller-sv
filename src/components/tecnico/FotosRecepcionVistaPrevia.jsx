import React, { useEffect, useState } from "react";
import { Camera, CheckCircle2 } from "lucide-react";

const angulos = ["Frontal", "Lateral izquierdo", "Trasera", "Lateral derecho"];

function FotoPorAngulo({ angulo, file, onChange }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) { setUrl(""); return; }
    const local = URL.createObjectURL(file);
    setUrl(local);
    return () => URL.revokeObjectURL(local);
  }, [file]);
  return (
    <div className="min-w-0 space-y-2 rounded-xl border bg-white p-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-gray-950">
        {file ? <CheckCircle2 className="h-5 w-5 shrink-0 text-green-700" aria-hidden="true" /> : <Camera className="h-5 w-5 shrink-0 text-red-800" aria-hidden="true" />}
        {angulo}
      </p>
      {url && <img className="h-28 w-full rounded-lg object-contain bg-gray-100" src={url} alt={`Vista previa: ${angulo}`} />}
      <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-lg border border-gray-300 px-2 text-center text-sm font-semibold text-gray-900 focus-within:outline focus-within:outline-2 focus-within:outline-red-800">
        <span aria-hidden="true">{file ? "Cambiar foto" : "Agregar foto"}</span>
        <input type="file" accept="image/*" className="sr-only" aria-label={`${file ? "Cambiar" : "Agregar"} foto: ${angulo}`}
          onChange={(e) => { const foto = e.target.files?.[0]; if (foto) onChange(angulo, foto); e.target.value = ""; }} />
      </label>
    </div>
  );
}

export default function FotosRecepcionVistaPrevia({ fotos, onChange }) {
  const total = angulos.filter((angulo) => fotos[angulo]).length;
  return (
    <fieldset className="min-w-0 space-y-2 rounded-2xl border border-gray-200 bg-gray-50 p-3">
      <legend className="px-1 text-base font-bold text-gray-950">Fotos del carro</legend>
      <p className="text-sm text-gray-700">Una por cada lado. Si ves un daño, podés tomar además una foto de cerca en la inspección.</p>
      <p role="status" className="text-sm font-semibold text-gray-900">{total} de 4 fotos · {total === 4 ? "Fotos completas" : "Fotos pendientes"}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {angulos.map((angulo) => <FotoPorAngulo key={angulo} angulo={angulo} file={fotos[angulo]} onChange={onChange} />)}
      </div>
      <p className="text-xs text-gray-600">Solo para probar. Las fotos no se suben.</p>
    </fieldset>
  );
}
