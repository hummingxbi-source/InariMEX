import { createRequestHandler } from "react-router";
import { conEncabezadosDeSeguridad, generarNonce } from "../server/nucleo/encabezados";
import { cerrarSiEstaSuspendida } from "../server/nucleo/sesion/suspendida";
import { correrTarea } from "./tareas";

declare module "react-router" {
  export interface AppLoadContext {
    cloudflare: {
      env: Env;
      ctx: ExecutionContext;
    };
    /** Nonce de la CSP de esta respuesta (server/nucleo/encabezados.ts). */
    nonce: string;
  }
}

const manejador = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

export default {
  async fetch(request, env, ctx) {
    const nonce = generarNonce();
    const respuesta = await cerrarSiEstaSuspendida(
      request,
      await manejador(request, { cloudflare: { env, ctx }, nonce }),
      env,
    );
    return conEncabezadosDeSeguridad(respuesta, { nonce, ambiente: env.AMBIENTE });
  },
  async scheduled(tarea, env) {
    await correrTarea(tarea.cron, env);
  },
} satisfies ExportedHandler<Env>;
