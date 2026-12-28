import { Boton, clasesBoton, Logo } from "@inarimex/ui";
import { isRouteErrorResponse } from "react-router";
import { Zorro } from "../recorrido/Zorro";

/**
 * Cuando una dirección no existe o algo falla (IDENTIDAD, sección 6). El zorro solo sale si no
 * encontró la página; una falla nuestra va sin zorro y con texto directo.
 *
 * Los enlaces son `<a>` y no `<Link>`: recargan la app completa, por si la que falló fue ella.
 */
export function PantallaDeError({ error }: { error: unknown }) {
  const noExiste = isRouteErrorResponse(error) && error.status === 404;
  // El tope por persona (server/nucleo/limite-persona.ts).
  const muyRapido = isRouteErrorResponse(error) && error.status === 429;
  const titulo = noExiste
    ? "No encontré esta página"
    : muyRapido
      ? "Espera un minuto"
      : "Algo salió mal";
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-6 py-10">
      <title>{`${titulo} · InariMex`}</title>
      <Logo />
      {noExiste && <Zorro moverCola className="w-28" />}
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">{titulo}</h1>
        <p className="text-lg text-ink-soft">
          {noExiste
            ? "Puede que el enlace esté incompleto o que ya no exista. Te llevo de regreso."
            : muyRapido
              ? "Recibí demasiadas peticiones de tu cuenta. En un minuto puedes seguir."
              : "No es algo que hayas hecho tú. Revisa tu conexión e intenta de nuevo."}
        </p>
      </header>
      {noExiste ? (
        <a href="/" className={clasesBoton("principal", true)}>
          Ir al inicio
        </a>
      ) : (
        <div className="flex flex-col gap-2">
          <Boton type="button" anchoCompleto onClick={() => window.location.reload()}>
            Intentar de nuevo
          </Boton>
          <a
            href="/"
            className="inline-flex min-h-11 items-center justify-center text-sky-600 underline-offset-4 hover:underline"
          >
            Ir al inicio
          </a>
        </div>
      )}
    </main>
  );
}
