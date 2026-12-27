import { useEffect, useRef } from "react";
import { isRouteErrorResponse, useMatches } from "react-router";
import { anotarError, medir, nombreDePantalla } from "./medir";

const usePantalla = () => nombreDePantalla(useMatches().at(-1)?.id);

/** Mide la visita. No pinta nada. */
export function Medicion() {
  const pantalla = usePantalla();
  const actual = useRef(pantalla);
  useEffect(() => {
    actual.current = pantalla;
  }, [pantalla]);
  useEffect(() => medir(() => actual.current), []);
  return null;
}

/** Anota la falla que llevó a la pantalla de error. Un 404 no es una falla. */
export function AnotarFalla({ error }: { error: unknown }) {
  const pantalla = usePantalla();
  useEffect(() => {
    if (!isRouteErrorResponse(error)) anotarError(error, pantalla);
    else if (error.status >= 500) anotarError(`Respuesta ${error.status}`, pantalla);
  }, [error, pantalla]);
  return null;
}
