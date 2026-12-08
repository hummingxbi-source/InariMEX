// Borrador local del CV (RF-10: "si pierde conexión, lo escrito no se pierde y se sincroniza al
// volver"). Vive en localStorage del propio dispositivo; nunca guarda tokens (ARQUITECTURA 9.1).
// La clave depende de la cuenta, así que otra persona que entre en el mismo celular no lo ve, y
// se borra al salir de la cuenta.

export const PREFIJO_BORRADOR = "inarimex:borrador:";

export type Borrador = {
  /** Pares nombre → valor del formulario (los campos repetidos, como turnos, van varias veces). */
  valores: [string, string][];
  guardadoEn: number;
  /** El envío se intentó sin conexión y hay que mandarlo al volver. */
  pendiente: boolean;
};

const CAMPOS_IGNORADOS = new Set(["intencion"]);

export function leerBorrador(clave: string): Borrador | null {
  try {
    const crudo = window.localStorage.getItem(PREFIJO_BORRADOR + clave);
    if (!crudo) return null;
    const datos = JSON.parse(crudo) as Borrador;
    return Array.isArray(datos.valores) ? datos : null;
  } catch {
    return null;
  }
}

export const hayBorrador = (clave: string) => leerBorrador(clave) !== null;

export function escribirBorrador(clave: string, borrador: Borrador): void {
  try {
    window.localStorage.setItem(PREFIJO_BORRADOR + clave, JSON.stringify(borrador));
  } catch {
    // Sin espacio o modo privado: se sigue sin borrador.
  }
}

export function borrarBorrador(clave: string): void {
  try {
    window.localStorage.removeItem(PREFIJO_BORRADOR + clave);
  } catch {}
}

/** Borra todos los borradores del CV en este dispositivo (al salir de la cuenta). */
export function borrarTodosLosBorradores(): void {
  try {
    const claves: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const clave = window.localStorage.key(i);
      if (clave?.startsWith(PREFIJO_BORRADOR)) claves.push(clave);
    }
    for (const clave of claves) window.localStorage.removeItem(clave);
  } catch {}
}

/** Lee los campos con nombre del formulario, sin archivos ni campos internos. */
export function valoresDe(formulario: HTMLFormElement): [string, string][] {
  const pares: [string, string][] = [];
  for (const [nombre, valor] of new FormData(formulario)) {
    if (typeof valor === "string" && !CAMPOS_IGNORADOS.has(nombre)) pares.push([nombre, valor]);
  }
  return pares;
}

/** Vuelve a poner los valores del borrador en el formulario. */
export function restaurar(formulario: HTMLFormElement, valores: [string, string][]): void {
  for (const elemento of Array.from(formulario.elements)) {
    if (
      !(elemento instanceof HTMLInputElement) &&
      !(elemento instanceof HTMLTextAreaElement) &&
      !(elemento instanceof HTMLSelectElement)
    ) {
      continue;
    }
    if (!elemento.name || CAMPOS_IGNORADOS.has(elemento.name)) continue;
    if (!(elemento instanceof HTMLSelectElement) && elemento.readOnly) continue;
    if (elemento instanceof HTMLInputElement && elemento.type === "hidden") continue;
    const delCampo = valores.filter(([nombre]) => nombre === elemento.name).map(([, v]) => v);
    if (
      elemento instanceof HTMLInputElement &&
      (elemento.type === "checkbox" || elemento.type === "radio")
    ) {
      elemento.checked = delCampo.includes(elemento.value);
    } else if (!(elemento instanceof HTMLInputElement && elemento.type === "file")) {
      elemento.value = delCampo.at(-1) ?? "";
    }
  }
}

export function iguales(a: [string, string][], b: [string, string][]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
