// Invitación a instalar la app (RF-91). Chrome y Android avisan una sola vez, al cargar la página,
// que la app se puede instalar (evento `beforeinstallprompt`). Se guarda ese aviso desde que se
// carga este módulo para usarlo después de un logro (terminar el CV), no al entrar.

type AvisoInstalacion = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let avisoGuardado: AvisoInstalacion | null = null;
const oyentes = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (evento) => {
    // Sin la barrita automática del navegador: la app ofrece su propio botón en el momento justo.
    evento.preventDefault();
    avisoGuardado = evento as AvisoInstalacion;
    for (const avisar of oyentes) avisar();
  });
  window.addEventListener("appinstalled", () => {
    avisoGuardado = null;
    for (const avisar of oyentes) avisar();
  });
}

export const LLAVE_DESCARTADA = "inarimex:instalar-descartado";

export type FormaDeInstalar = "boton" | "iphone" | "android" | "instalada" | "ninguna";

/** Cómo se puede instalar en este dispositivo. */
export function formaDeInstalar(): FormaDeInstalar {
  if (typeof window === "undefined") return "ninguna";
  const enPantallaDeInicio =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (enPantallaDeInicio) return "instalada";
  if (avisoGuardado) return "boton";
  // iPhone y iPad no tienen el aviso: se instala desde Compartir en Safari.
  const esIos =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (esIos) return "iphone";
  // Android sin el aviso de Chrome (otro navegador, o ya lo rechazó antes): pasos a mano.
  return /android/i.test(navigator.userAgent) ? "android" : "ninguna";
}

export async function instalar(): Promise<boolean> {
  if (!avisoGuardado) return false;
  await avisoGuardado.prompt();
  const { outcome } = await avisoGuardado.userChoice;
  avisoGuardado = null;
  for (const avisar of oyentes) avisar();
  return outcome === "accepted";
}

export function alCambiar(avisar: () => void): () => void {
  oyentes.add(avisar);
  return () => oyentes.delete(avisar);
}

export function descartada(): boolean {
  try {
    return window.localStorage.getItem(LLAVE_DESCARTADA) === "1";
  } catch {
    return false;
  }
}

// En iPhone, Safari no se entera de que la app ya se agregó a la pantalla de inicio: la persona
// lo confirma con "Ya la agregué" al terminar la guía y dejamos de ofrecerla en el navegador.
export const LLAVE_AGREGADA = "inarimex:instalar-agregada";

export function marcarAgregada(): void {
  try {
    window.localStorage.setItem(LLAVE_AGREGADA, "1");
  } catch {}
}

export function yaAgregada(): boolean {
  try {
    return window.localStorage.getItem(LLAVE_AGREGADA) === "1";
  } catch {
    return false;
  }
}

export function descartar(): void {
  try {
    window.localStorage.setItem(LLAVE_DESCARTADA, "1");
  } catch {}
}
