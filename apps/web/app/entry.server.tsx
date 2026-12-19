import { isbot } from "isbot";
import { renderToReadableStream } from "react-dom/server";
import type { AppLoadContext, EntryContext } from "react-router";
import { ServerRouter } from "react-router";
import { ContextoNonce } from "./nonce";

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
