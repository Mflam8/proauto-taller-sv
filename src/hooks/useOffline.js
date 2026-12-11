import { useEffect, useState } from "react";
import {
  estaEnLinea,
  leerCola,
  EVENTO_COLA_CAMBIO,
  sincronizarCola,
} from "@/lib/offline";

export function useConexion() {
  const [enLinea, setEnLinea] = useState(estaEnLinea);

  useEffect(() => {
    const alConectar = () => setEnLinea(true);
    const alDesconectar = () => setEnLinea(false);
    window.addEventListener("online", alConectar);
    window.addEventListener("offline", alDesconectar);
    return () => {
      window.removeEventListener("online", alConectar);
      window.removeEventListener("offline", alDesconectar);
    };
  }, []);

  return enLinea;
}

export function useCola() {
  const [cola, setCola] = useState(leerCola);

  useEffect(() => {
    const actualizar = () => setCola(leerCola());
    window.addEventListener(EVENTO_COLA_CAMBIO, actualizar);
    window.addEventListener("storage", actualizar);
    return () => {
      window.removeEventListener(EVENTO_COLA_CAMBIO, actualizar);
      window.removeEventListener("storage", actualizar);
    };
  }, []);

  return cola;
}

// Sincroniza sola al volver el internet y cada 45 segundos si queda algo pendiente.
export function useSincronizacionAutomatica() {
  const enLinea = useConexion();
  const cola = useCola();

  useEffect(() => {
    if (!enLinea) return;
    sincronizarCola();
    const temporizador = setInterval(() => {
      if (leerCola().length) sincronizarCola();
    }, 45000);
    return () => clearInterval(temporizador);
  }, [enLinea, cola.length]);
}