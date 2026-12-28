import { anotarFalla } from "./fallas";

// Datos personales fuera de los registros (RNF-38). Los guarda Cloudflare y los puede leer
// cualquiera con acceso a la cuenta, así que ahí no va nada que identifique a una persona.

/** Campos que se ocultan por su nombre: un nombre propio no se reconoce por su forma. */
const CAMPO_PRIVADO =
  /nombre|apellido|correo|e?mail|telefono|phone|celular|whatsapp|direccion|domicilio|calle|curp|rfc|contrasena|password|token|secreto|secret|llave|cookie|authorization|codigo_postal|nacimiento/i;

const EN_TEXTO: [RegExp, string][] = [
  // Primero lo que puede traer un correo o un número dentro.
  [/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]+)?/g, "[token]"],
  [/([?&](?:token_hash|token|code|codigo|correo|email|buscar|q)=)[^&\s"']+/gi, "$1[oculto]"],
  [/[\w.%+'-]+(?:@|%40)[\w-]+(?:\.[\w-]+)+/g, "[correo]"],
  // CURP y RFC (persona o empresa).
  [/\b[A-ZÑ&]{4}\d{6}[HMX][A-Z]{5}[A-Z\d]\d\b/gi, "[curp]"],
  [/\b[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}\b/gi, "[rfc]"],
  // Diez dígitos, con o sin +52, espacios, guiones o paréntesis. Sin tocar los de un UUID.
  [
    /(?<![\w-])(?:\+?52[\s.-]?1?[\s.-]?)?\(?\d{2,3}\)?[\s.-]?\d{3,4}[\s.-]?\d{4}(?![\w-])/g,
    "[teléfono]",
  ],
];

const TEXTO_MAXIMO = 4_000;
const NIVELES = 5;

export function enmascararTexto(texto: string): string {
  const limpio = EN_TEXTO.reduce((t, [patron, por]) => t.replace(patron, por), texto);
  return limpio.length > TEXTO_MAXIMO ? `${limpio.slice(0, TEXTO_MAXIMO)}…` : limpio;
}

/** Copia de lo que se va a registrar, sin datos personales. No cambia el original. */
export function enmascarar(valor: unknown, nivel = 0): unknown {
  if (typeof valor === "string") return enmascararTexto(valor);
  if (typeof valor !== "object" || valor === null) return valor;
  if (nivel >= NIVELES) return "[…]";
  if (valor instanceof Error) {
    // De un error solo pasa lo que sirve para depurar. `details` y `hint` de Postgres traen renglones.
    const { code, status, cause } = valor as Error & { code?: unknown; status?: unknown };
    return {
      error: valor.name,
      mensaje: enmascararTexto(valor.message),
      ...(code === undefined ? {} : { codigo: enmascarar(code, nivel + 1) }),
      ...(status === undefined ? {} : { estado: enmascarar(status, nivel + 1) }),
      ...(valor.stack ? { pila: enmascararTexto(valor.stack) } : {}),
      ...(cause === undefined ? {} : { causa: enmascarar(cause, nivel + 1) }),
    };
  }
  if (Array.isArray(valor)) return valor.map((v) => enmascarar(v, nivel + 1));
  if (valor instanceof Date) return valor.toISOString();
  if (valor instanceof URL) return enmascararTexto(valor.href);
  // Request, Response, Map…: su contenido no se ve en Object.entries, y no hace falta.
  const prototipo = Object.getPrototypeOf(valor);
  if (prototipo !== Object.prototype && prototipo !== null) {
    return `[${valor.constructor?.name ?? "objeto"}]`;
  }
  return Object.fromEntries(
    Object.entries(valor).map(([campo, v]) => [
      campo,
      // Un conteo ({ correos: 3 }) no identifica a nadie.
      CAMPO_PRIVADO.test(campo) && typeof v !== "number" && typeof v !== "boolean" && v !== null
        ? "[oculto]"
        : enmascarar(v, nivel + 1),
    ]),
  );
}

const PROTEGIDA = Symbol.for("inarimex.registros");
type Consola = Pick<Console, "debug" | "error" | "info" | "log" | "warn">;

/**
 * Pasa por `enmascarar` todo lo que se escriba en la consola: lo de la app, React Router y las
 * librerías. Se llama una vez, al arrancar el Worker, y así nadie tiene que acordarse.
 * Los errores, ya limpios, también se juntan para /admin/salud (D-150).
 */
export function protegerRegistros(consola: Consola & { [PROTEGIDA]?: true } = console): void {
  if (consola[PROTEGIDA]) return;
  for (const nivel of ["debug", "error", "info", "log", "warn"] as const) {
    const escribir = consola[nivel].bind(consola);
    consola[nivel] = (...partes: unknown[]) => {
      let limpias: unknown[];
      try {
        limpias = partes.map((parte) => enmascarar(parte));
      } catch {
        // Mejor perder el detalle que tirar la petición o dejar pasar algo sin revisar.
        limpias = ["registro_sin_leer"];
      }
      escribir(...limpias);
      if (nivel === "error") anotarFalla(limpias);
    };
  }
  consola[PROTEGIDA] = true;
}
