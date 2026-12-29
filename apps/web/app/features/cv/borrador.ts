// Borrador del CV en el dispositivo (RF-92, D-008, D-192). Lo que la persona escribe se copia a
// localStorage mientras escribe, así que no se pierde si se va la señal o se cierra la app.
// - Solo valores del formulario. Nunca sesiones, archivos ni campos ocultos.
// - La clave sale de la cuenta: otra persona en el mismo celular no lo ve.
// - Se borra al guardar, al salir de la cuenta y a los 7 días.

export const PREFIJO_BORRADOR = "inarimex:borrador:";
export const DIAS_BORRADOR = 7;

/** Pares nombre y valor. Las casillas del mismo grupo (los turnos) se repiten. */
export type Valores = [string, string][];
type Guardado = { valores: Valores; en: number };
type CampoDeTexto = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function leerGuardado(llave: string): Guardado | null {
  try {
    const datos = JSON.parse(localStorage.getItem(llave) ?? "null") as Guardado | null;
    return Array.isArray(datos?.valores) && typeof datos.en === "number" ? datos : null;
  } catch {
    return null;
  }
}

export const leerBorrador = (clave: string): Valores | null =>
  leerGuardado(PREFIJO_BORRADOR + clave)?.valores ?? null;

export function escribirBorrador(clave: string, valores: Valores, ahora = Date.now()): void {
  try {
    localStorage.setItem(PREFIJO_BORRADOR + clave, JSON.stringify({ valores, en: ahora }));
  } catch {
    // Sin espacio o en modo privado se sigue sin borrador.
  }
}

export function borrarBorrador(clave: string): void {
  try {
    localStorage.removeItem(PREFIJO_BORRADOR + clave);
  } catch {
    // Sin acceso al almacenamiento no hay nada guardado.
  }
}

/** Deja solo los borradores de esta cuenta que no han vencido. Sin cuenta (al salir), borra todos. */
export function limpiarBorradores(cuenta: string | null, ahora = Date.now()): void {
  try {
    for (const llave of Object.keys(localStorage)) {
      if (!llave.startsWith(PREFIJO_BORRADOR)) continue;
      const suyo = cuenta !== null && llave.startsWith(`${PREFIJO_BORRADOR}${cuenta}:`);
      const en = leerGuardado(llave)?.en ?? 0;
      if (!suyo || ahora - en > DIAS_BORRADOR * 86_400_000) localStorage.removeItem(llave);
    }
  } catch {
    // Igual que arriba.
  }
}

/** El primero de estos formularios que tiene un borrador de la cuenta. */
export const primerBorrador = (cuenta: string, formularios: string[]): string | null =>
  formularios.find((f) => leerBorrador(`${cuenta}:${f}`)) ?? null;

const esCasilla = (campo: CampoDeTexto): campo is HTMLInputElement =>
  campo.type === "checkbox" || campo.type === "radio";

function camposDe(formulario: HTMLFormElement): CampoDeTexto[] {
  return (Array.from(formulario.elements) as CampoDeTexto[]).filter(
    (campo) =>
      ["INPUT", "TEXTAREA", "SELECT"].includes(campo.tagName) &&
      campo.name !== "" &&
      !["hidden", "file", "password", "submit", "button"].includes(campo.type),
  );
}

export const valoresDe = (formulario: HTMLFormElement): Valores =>
  camposDe(formulario)
    .filter((campo) => !esCasilla(campo) || campo.checked)
    .map((campo) => [campo.name, campo.value]);

export const iguales = (a: Valores, b: Valores) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Pone los valores como si la persona los escribiera, para que React se entere también en los campos
 * que controla. Regresa si cambió algo: al marcar una casilla pueden aparecer otros campos.
 */
export function ponerValores(formulario: HTMLFormElement, valores: Valores): boolean {
  let cambio = false;
  for (const campo of camposDe(formulario)) {
    const suyos = valores.filter(([nombre]) => nombre === campo.name).map(([, valor]) => valor);
    if (esCasilla(campo)) {
      // Un radio no se puede desmarcar con un toque.
      const marcar = suyos.includes(campo.value);
      if (campo.checked === marcar || (campo.type === "radio" && !marcar)) continue;
      campo.click();
      cambio = true;
    } else {
      const valor = suyos[0];
      if (valor === undefined || campo.value === valor) continue;
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), "value")?.set?.call(
        campo,
        valor,
      );
      campo.dispatchEvent(
        new Event(campo.tagName === "SELECT" ? "change" : "input", { bubbles: true }),
      );
      cambio = true;
    }
  }
  return cambio;
}
