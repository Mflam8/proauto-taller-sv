import React, { useRef, useState } from "react";
import { Car, ChevronRight, CircleCheck } from "lucide-react";
import FotosRecepcionVistaPrevia from "./FotosRecepcionVistaPrevia";

const campos = [
  ["nombre", "Nombre de quien deja el carro", "text", "Persona de prueba", 100],
  ["telefono", "Teléfono de contacto", "tel", "0000-0000", 25],
];
const input = "min-h-12 w-full rounded-xl border border-gray-300 bg-white px-3 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-700";
const boton = "min-h-12 w-full rounded-xl bg-red-800 px-4 py-2.5 text-base font-bold text-white hover:bg-red-900";
const obtenerDatos = (form) => Object.fromEntries(
  [...new FormData(form)].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, v.trim()])
);
const normalizarPlaca = (placa) => placa.toUpperCase().replace(/[\s-]/g, "");
const inventados = {
  PRUEBA001: { tieneExpediente: true, vehiculo: "Toyota RAV4 · ejemplo", expediente: "EXP-PRUEBA-001" },
  PRUEBA002: { tieneExpediente: false, vehiculo: "Honda Civic · ejemplo" },
};
const buscarPlaca = (placa, ingresos = {}) => {
  const clave = normalizarPlaca(placa);
  if (!/^[A-Z0-9]{2,18}$/.test(clave)) return { estado: "error" };
  const existe = Object.hasOwn(ingresos, clave) ? ingresos[clave] : inventados[clave];
  return { ...existe, estado: existe?.tieneExpediente ? "activo" : existe ? "historial" : "nuevo" };
};

const validar = ({ nombre, telefono }) => {
  if (!nombre) return ["nombre", "Anotá quién dejó el carro."];
  if (!telefono || !/^\+?[\d().\s-]+$/.test(telefono) || !/^\d{8,15}$/.test(telefono.replace(/\D/g, ""))) {
    return ["telefono", "Escribí un teléfono de 8 a 15 dígitos."];
  }
  return null;
};

export default function RecibirCarroVistaPrevia() {
  const [vista, setVista] = useState("inicio");
  const [error, setError] = useState(null);
  const [placa, setPlaca] = useState("");
  const [resultado, setResultado] = useState(null);
  const [ingresos, setIngresos] = useState({});
  const [fotos, setFotos] = useState({});
  const totalFotos = Object.keys(fotos).length;
  const abrir = useRef(null);

  function buscar(e) {
    e.preventDefault();
    procesarPlaca(obtenerDatos(e.currentTarget).placa, e.currentTarget);
  }

  function procesarPlaca(placaBuscada, form) {
    const encontrado = buscarPlaca(placaBuscada, ingresos);
    if (encontrado.estado === "error") {
      setError(["placa", "Escribí la placa. Podés usar letras, números, espacios o guiones."]);
      form?.elements.namedItem("placa")?.focus();
      return;
    }
    setPlaca(placaBuscada.toUpperCase());
    setResultado(encontrado);
    setError(null);
    setVista("resultado");
  }

  function guardar(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = obtenerDatos(form);
    const fallo = validar(datos);
    if (fallo) {
      setError(fallo);
      form.elements.namedItem(fallo[0])?.focus();
      return;
    }
    if (!resultado || resultado.estado === "activo") return;
    setIngresos((actual) => ({ ...actual, [normalizarPlaca(placa)]: {
      tieneExpediente: true, vehiculo: resultado.vehiculo || "Carro de prueba", expediente: "Recepción de esta prueba",
    } }));
    setError(null);
    setVista("recibido");
  }

  const cerrar = () => {
    setVista("inicio");
    setPlaca("");
    setResultado(null);
    setFotos({});
    setError(null);
    requestAnimationFrame(() => abrir.current?.focus());
  };

  if (vista === "inicio") return (
    <button ref={abrir} type="button" onClick={() => setVista("buscar")}
      className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-red-800 px-4 py-3 text-left text-white shadow-sm hover:bg-red-900">
      <Car className="h-6 w-6 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold leading-tight">Recibir carro</span>
        <span className="block text-sm text-red-100">Vista previa · usá datos inventados</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
    </button>
  );

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6" aria-label="Recepción de vehículo">
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-red-800">Vista previa · no guarda en el taller</p>
      {vista === "buscar" ? (
        <form noValidate onSubmit={buscar} className="space-y-3">
          <h2 className="text-2xl font-extrabold text-gray-950">Buscá la placa</h2>
          <p className="text-sm text-gray-700">Primero revisá si el carro ya está en el taller o si ha venido antes.</p>
          <label className="block space-y-1 text-sm font-semibold text-gray-900">
            <span className="block">Placa</span>
            <input name="placa" defaultValue={placa} autoCapitalize="characters" autoComplete="off" spellCheck={false}
              aria-invalid={!!error || undefined} aria-describedby={error ? "recepcion-placa-error" : undefined}
              placeholder="Ej. PRUEBA-001" maxLength={24} className={input} />
          </label>
          {error && <p id="recepcion-placa-error" role="alert" className="text-sm font-semibold text-red-900">{error[1]}</p>}
          <button type="submit" className={boton}>Buscar placa</button>
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-gray-900">Probá con un carro inventado</p>
            {[
              ["PRUEBA-001", "Está en el taller"],
              ["PRUEBA-002", "Ya vino antes"],
              ["PRUEBA-003", "Primera visita"],
            ].map(([ejemplo, texto]) => (
              <button key={ejemplo} type="button" onClick={() => procesarPlaca(ejemplo)}
                className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 rounded-lg border border-gray-200 px-3 py-2 text-left text-sm text-gray-900 hover:bg-gray-50">
                <strong>{ejemplo}</strong><span>{texto}</span>
              </button>
            ))}
            <p className="text-xs text-gray-600">Esta vista no busca en los registros reales del taller.</p>
          </div>
          <button type="button" className="min-h-11 text-sm font-semibold text-gray-700" onClick={cerrar}>Cancelar</button>
        </form>
      ) : vista === "resultado" ? (
        <div className="space-y-3">
          <h2 className="break-words text-2xl font-extrabold text-gray-950">{placa}</h2>
          <div role="status">
            <p className="font-bold text-gray-950">{resultado.estado === "activo" ? "Este carro ya está en el taller" : resultado.estado === "historial" ? "Este carro ya está registrado" : "No encontramos esta placa"}</p>
            <p className="text-sm text-gray-700">{resultado.estado === "activo" ? "Abrí la ficha existente. No hace falta recibirlo de nuevo." : resultado.estado === "historial" ? "Usá el mismo vehículo para registrar esta visita sin perder su historial." : "Continuá para recibir este carro por primera vez."}</p>
            {resultado.vehiculo && <p className="mt-1 text-sm font-semibold text-gray-800">{resultado.vehiculo}</p>}
          </div>
          <button type="button" className={boton}
            onClick={() => { setError(null); setVista(resultado.estado === "activo" ? "existente" : "formulario"); }}>
            {resultado.estado === "activo" ? "Ver expediente abierto" : resultado.estado === "historial" ? "Registrar nueva visita" : "Recibir carro nuevo"}
          </button>
          <button type="button" className="min-h-11 text-sm font-semibold text-gray-700" onClick={() => setVista("buscar")}>Buscar otra placa</button>
        </div>
      ) : vista === "existente" ? (
        <div className="space-y-3">
          <h2 className="break-words text-2xl font-extrabold text-gray-950">{placa}</h2>
          <p className="text-sm font-semibold text-gray-800">Expediente abierto · {resultado.expediente}</p>
          <p className="text-sm text-gray-700">Esta es una ficha inventada. No se creó otro expediente.</p>
          <button type="button" className={boton} onClick={() => setVista("buscar")}>Buscar otra placa</button>
        </div>
      ) : vista === "recibido" ? (
        <>
          <div role="status" className="space-y-2">
            <p className="flex items-center gap-2 text-xl font-bold text-gray-950">
              <CircleCheck className="h-6 w-6 text-green-700" aria-hidden="true" /> Carro recibido
            </p>
            <p className="break-words text-2xl font-extrabold text-gray-950">{placa}</p>
            <p className="inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-950">Cliente por confirmar</p>
            <p className="text-sm font-semibold text-gray-900">{totalFotos} de 4 fotos · {totalFotos === 4 ? "Fotos completas" : "Fotos pendientes"}</p>
            <p className="text-sm text-gray-700">Así lo dejaría la app hasta que oficina vincule al cliente. En esta vista no se creó una ficha real.</p>
          </div>
          <button type="button" className={`${boton} mt-4`} onClick={cerrar}>Volver</button>
        </>
      ) : (
        <form noValidate onSubmit={guardar} className="space-y-4">
          <div>
            <h2 className="text-2xl font-extrabold text-gray-950">{resultado.estado === "historial" ? "Registrar nueva visita" : "Recibir carro nuevo"}</h2>
            <p className="break-words text-lg font-bold text-gray-950">{placa}</p>
            {resultado.vehiculo && <p className="text-sm font-semibold text-gray-800">{resultado.vehiculo}</p>}
            <p className="text-sm text-gray-700">Anotá quién lo deja. No necesitás crear primero al cliente.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {campos.map(([id, label, tipo, ejemplo, max]) => (
              <label key={id} className="min-w-0 space-y-1 text-sm font-semibold text-gray-900">
                <span className="block">{label} *</span>
                <input name={id} type={tipo} required maxLength={max} placeholder={ejemplo} autoComplete="off"
                  aria-invalid={error?.[0] === id || undefined} aria-describedby={error?.[0] === id ? "recepcion-error" : undefined} className={input} />
              </label>
            ))}
            <fieldset className="col-span-full min-w-0 space-y-2 text-gray-900">
              <legend className="text-sm font-semibold">Kilometraje o millaje</legend>
              <input name="odometro" inputMode="numeric" maxLength={10} aria-label="Lectura del odómetro"
                placeholder="Ej. 62919" className={`${input} min-h-14 min-w-0 text-lg`} />
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Unidad del odómetro">
                {["km", "millas"].map((unidad) => (
                  <label key={unidad} className="min-w-0 cursor-pointer">
                    <input type="radio" name="unidad" value={unidad} defaultChecked={unidad === "km"} className="peer sr-only" />
                    <span className="flex min-h-12 items-center justify-center rounded-xl border border-gray-300 px-2 text-base font-semibold peer-checked:border-red-800 peer-checked:bg-red-50 peer-checked:text-red-900 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-red-700">{unidad}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <label className="block space-y-1 text-sm font-semibold text-gray-900">
            <span className="block">¿Qué dijo el cliente?</span>
            <textarea name="motivo" rows={2} maxLength={500} className={`${input} py-2`} placeholder="Ej. Vibra cuando freno" />
          </label>
          <FotosRecepcionVistaPrevia fotos={fotos} onChange={(angulo, archivo) => setFotos((actual) => ({ ...actual, [angulo]: archivo }))} />
          <label className="block space-y-1 text-sm font-semibold text-gray-900">
            <span className="block">¿Hay algún daño que conviene señalar? (opcional)</span>
            <textarea name="danos" rows={2} maxLength={500} className={`${input} py-2`} placeholder="Ej. Rayón en la puerta trasera derecha" />
          </label>
          {error && <p id="recepcion-error" role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-900">{error[1]}</p>}
          <button type="submit" className={boton}>Guardar recepción</button>
          <button type="button" className="min-h-11 w-full rounded-xl border border-gray-300 text-sm font-semibold text-gray-700" onClick={cerrar}>Cancelar</button>
        </form>
      )}
    </section>
  );
}
