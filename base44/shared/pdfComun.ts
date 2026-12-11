// Utilidades compartidas por los PDF que se envían por correo (facturas y cotizaciones).

export const LOGO_URL = "https://media.base44.com/images/public/691be028b7c98b3edbc7aec7/3462a2501_527724637_10228100711375307_2433035938491200389_n.jpg";

export function abToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)) as unknown as number[]);
  }
  return btoa(binary);
}

export function texto(valor: unknown): string {
  return valor == null ? "" : String(valor);
}

// Nombre anterior, se mantiene para los documentos que ya lo usaban.
export const escapeText = texto;

export function fmtMoney(n: number): string {
  return (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtDate(d: string | Date | null | undefined): string {
  if (!d) return new Date().toLocaleDateString("es-SV");
  try {
    return new Date(d).toLocaleDateString("es-SV", { day: "2-digit", month: "long", year: "numeric" });
  } catch {
    return String(d);
  }
}

// Descarga el logo del taller como data URL (opcional: si falla, el PDF sale sin logo).
export async function cargarLogoDataUrl(): Promise<string | null> {
  try {
    const resp = await fetch(LOGO_URL, { signal: AbortSignal.timeout(10000) });
    if (!resp.ok) return null;
    return `data:image/jpeg;base64,${abToBase64(await resp.arrayBuffer())}`;
  } catch {
    return null;
  }
}