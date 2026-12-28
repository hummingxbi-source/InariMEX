import { data } from "react-router";
import { DemasiadasPeticiones } from "../../../server/nucleo";

/** La dirección pública de la app. En staging todavía no hay una: se usa la de la petición. */
export function origenPublico(request: Request, env: { URL_APP: string }): string {
  return new URL(URL.canParse(env.URL_APP) ? env.URL_APP : request.url).origin;
}

/** A un buscador que va muy rápido se le pide volver después. Lo demás es una falla. */
export function siVaMuyRapido(error: unknown): never {
  if (error instanceof DemasiadasPeticiones) {
    throw data(null, {
      status: 429,
      headers: { "Retry-After": String(error.reintentarEnSegundos) },
    });
  }
  throw error;
}
