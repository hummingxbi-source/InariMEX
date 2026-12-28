import { AsyncLocalStorage } from "node:async_hooks";

// Junta los errores del servidor para verlos en /admin/salud (RNF-53, D-150). Todo `console.error` de
// la app ya pasa por `protegerRegistros`; aquí se sabe en qué dirección o tarea ocurrió.

export type Anotador = (donde: string, texto: string) => Promise<void>;
type Contexto = {
  donde: string;
  anotar: Anotador;
  /** `ctx.waitUntil`: anotar nunca hace esperar a la persona. */
  esperar: (promesa: Promise<unknown>) => void;
  vistas: Set<string>;
  /** La base rechazó la sesión: lo que falle después es consecuencia. */
  sesionRechazada: boolean;
};

/** Una petición no llena la lista ella sola. */
const MAXIMO = 5;
const contexto = new AsyncLocalStorage<Contexto>();

// Lo que se rechaza a propósito no es una falla nuestra, y cualquiera lo puede provocar sin cuenta:
// si se anotara, taparía las fallas de verdad y mandaría alertas falsas. Sigue en los registros de
// Cloudflare. PT401 es una sesión cerrada o una cuenta suspendida (D-092, D-165); lo del origen es
// el mensaje con el que React Router rechaza lo que manda otro sitio.
const SESION_RECHAZADA = /\bPT401\b/;
const PETICION_RECHAZADA = /(^| · )Prohibido( · |$)|`origin` header/;

/** Corre `tarea`; los errores que registre se anotan con el lugar donde ocurrieron. */
export function conFallas<T>(
  donde: string,
  anotar: Anotador,
  esperar: Contexto["esperar"],
  tarea: () => T,
): T {
  return contexto.run({ donde, anotar, esperar, vistas: new Set(), sesionRechazada: false }, tarea);
}

/** Recibe lo que ya limpió `enmascarar`. Nunca lanza. */
export function anotarFalla(partes: readonly unknown[]): void {
  const c = contexto.getStore();
  if (!c) return;
  const texto = textoDeFalla(partes);
  if (SESION_RECHAZADA.test(texto)) c.sesionRechazada = true;
  if (c.sesionRechazada || PETICION_RECHAZADA.test(texto)) return;
  if (!texto || c.vistas.has(texto) || c.vistas.size >= MAXIMO) return;
  c.vistas.add(texto);
  c.esperar(
    // Fuera del contexto: si anotar falla, no se intenta anotar esa falla.
    contexto.exit(() => c.anotar(c.donde, texto)).catch(() => console.warn("falla_sin_anotar")),
  );
}

/** Lo único que se guarda de un objeto: el resto puede traer datos de alguien. */
const CAMPOS = ["operacion", "tipo", "error", "mensaje", "codigo", "estado"] as const;

/** El mismo error da siempre el mismo texto, para contarlo: sin identificadores ni valores. */
export function textoDeFalla(partes: readonly unknown[]): string {
  return (
    partes
      .flatMap((parte): unknown[] => {
        if (typeof parte !== "object" || parte === null) return [parte];
        const objeto = parte as Record<string, unknown>;
        return CAMPOS.map((campo) => objeto[campo]);
      })
      .filter((v) => typeof v === "string" || typeof v === "number")
      .join(" · ")
      .replace(/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}/gi, "[id]")
      // Postgres repite entre comillas lo que alguien escribió.
      .replace(/"[^"]*"/g, '"…"')
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 300)
  );
}

/** "/candidato/vacantes/<uuid>.data" → "/candidato/vacantes/:id". Nunca guarda la dirección real. */
export function lugarDe(url: string): string {
  const partes = new URL(url).pathname
    .replace(/\.data$/, "")
    .split("/")
    .filter(Boolean)
    .map((p) => (/^[a-z_][a-z0-9_-]{0,24}$/.test(p) && !/\d{3}/.test(p) ? p : ":id"));
  return `/${partes.join("/")}`.slice(0, 80);
}
