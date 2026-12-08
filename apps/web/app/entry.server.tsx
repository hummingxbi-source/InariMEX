import { isbot } from "isbot";
import { renderToReadableStream } from "react-dom/server";
import type { AppLoadContext, EntryContext } from "react-router";
import { ServerRouter } from "react-router";

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  _loadContext: AppLoadContext,
) {
  let estado = responseStatusCode;
  const cuerpo = await renderToReadableStream(
    <ServerRouter context={routerContext} url={request.url} />,
    {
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
