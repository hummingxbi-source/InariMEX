import { data } from "react-router";
import { EntradaInvalida, ErrorDeApp } from "./errores";

export type RespuestaDeFormulario = {
  error?: string;
  campos?: Record<string, string>;
  mensaje?: string;
};

/** Lo que una action devuelve a su pantalla cuando algo falla: mensaje claro y errores por campo. */
export function errorDeFormulario(error: unknown) {
  if (error instanceof EntradaInvalida) {
    const { formulario, ...campos } = error.campos;
    return data<RespuestaDeFormulario>(
      { error: formulario ?? error.mensajeParaUsuario, campos },
      { status: 400 },
    );
  }
  if (error instanceof ErrorDeApp) {
    const encabezados: HeadersInit =
      "reintentarEnSegundos" in error ? { "Retry-After": String(error.reintentarEnSegundos) } : {};
    return data<RespuestaDeFormulario>(
      { error: error.mensajeParaUsuario },
      { status: error.estado, headers: encabezados },
    );
  }
  console.error("error_inesperado", error);
  return data<RespuestaDeFormulario>(
    { error: "Algo salió mal de nuestro lado. Intenta de nuevo en un momento." },
    { status: 500 },
  );
}
