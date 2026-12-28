import { isbot } from "isbot";
import { renderToReadableStream } from "react-dom/server";
import type { AppLoadContext, EntryContext } from "react-router";
import { isRouteErrorResponse, ServerRouter } from "react-router";
import { ContextoNonce } from "./nonce";

/** Una dirección que no existe (muchas las prueban los bots) no es una falla nuestra. */
export function handleError(error: unknown, { request }: { request: Request }) {
  if (request.signal.aborted) return;
  if (isRouteErrorResponse(error) && error.status < 500) {
    console.warn("peticion_invalida", { estado: error.status });
  } else {
    console.error("ruta_fallo", isRouteErrorResponse(error) ? error.data : error);
  }
}

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  loadContext: AppLoadContext,
) {
  let estado = responseStatusCode;
  const cuerpo = await renderToReadableStream(
    <ContextoNonce.Provider value={loadContext.nonce}>
      {/* ServerRouter usa el nonce en los scripts del streaming de datos. */}
      <ServerRouter context={routerContext} url={request.url} nonce={loadContext.nonce} />
    </ContextoNonce.Provider>,
    {
      nonce: loadContext.nonce,
      signal: request.signal,
      onError(error: unknown) {
        estado = 500;
        console.error(error);
      },
    },
  );

  // Los bots reciben la página completa; las personas, en cuanto haya HTML.
  if (isbot(request.headers.get("user-agent") || "")) {
    await cuerpo.allReady;
  }

  responseHeaders.set("Content-Type", "text/html; charset=utf-8");
  return new Response(cuerpo, { headers: responseHeaders, status: estado });
}
