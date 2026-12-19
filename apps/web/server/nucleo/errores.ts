/**
 * Errores de la app. Las rutas los lanzan y `aRespuesta` los convierte en una respuesta segura:
 * mensaje claro en español, sin detalles internos (RNF-05).
 */
export class ErrorDeApp extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    readonly mensajeParaUsuario: string,
    opciones?: { cause?: unknown },
  ) {
    super(mensajeParaUsuario, opciones);
    this.name = new.target.name;
  }
}

export class NoAutenticado extends ErrorDeApp {
  constructor() {
    super(401, "no_autenticado", "Tu sesión terminó. Vuelve a entrar para continuar.");
  }
}

export class Prohibido extends ErrorDeApp {
  constructor() {
    super(403, "prohibido", "No tienes permiso para hacer esto.");
  }
}

export class NoEncontrado extends ErrorDeApp {
  constructor() {
    super(404, "no_encontrado", "No encontramos lo que buscas.");
  }
}

export class EntradaInvalida extends ErrorDeApp {
  constructor(readonly campos: Record<string, string> = {}) {
    super(400, "entrada_invalida", "Revisa los datos marcados.");
  }
}

export class DemasiadasPeticiones extends ErrorDeApp {
  constructor(readonly reintentarEnSegundos: number) {
    super(
      429,
      "demasiadas_peticiones",
      "Hiciste muchos intentos. Espera un momento y vuelve a probar.",
    );
  }
}

export type CuerpoDeError = {
  error: { codigo: string; mensaje: string; campos?: Record<string, string> };
};

/** Convierte cualquier error en una respuesta JSON sin filtrar detalles internos. */
export function aRespuesta(error: unknown): Response {
  if (error instanceof ErrorDeApp) {
    const cuerpo: CuerpoDeError = {
      error: { codigo: error.codigo, mensaje: error.mensajeParaUsuario },
    };
    const encabezados = new Headers({ "Cache-Control": "no-store" });
    if (error instanceof EntradaInvalida && Object.keys(error.campos).length > 0) {
      cuerpo.error.campos = error.campos;
    }
    if (error instanceof DemasiadasPeticiones) {
      encabezados.set("Retry-After", String(error.reintentarEnSegundos));
    }
    return Response.json(cuerpo, { status: error.estado, headers: encabezados });
  }

  // Error inesperado: se registra completo en el servidor, al usuario solo le llega un mensaje genérico.
  console.error("error_inesperado", error);
  return Response.json(
    {
      error: {
        codigo: "error_interno",
        mensaje: "Algo salió mal de nuestro lado. Intenta de nuevo en un momento.",
      },
    } satisfies CuerpoDeError,
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}
