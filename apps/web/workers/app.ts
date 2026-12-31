import { createRequestHandler } from "react-router";
import { anotarFallaDelServidor } from "../server/dominios/plataforma";
import { conConexion } from "../server/nucleo/conexion";
import { conEncabezadosDeSeguridad, generarNonce } from "../server/nucleo/encabezados";
import { conFallas, lugarDe } from "../server/nucleo/fallas";
import { frenarSiSePasa } from "../server/nucleo/limite-persona";
import { protegerRegistros } from "../server/nucleo/registro";
import { cerrarSiEstaSuspendida } from "../server/nucleo/sesion/suspendida";
import { correrTarea, nombreDeTarea } from "./tareas";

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

// Antes que nada: también cubre lo que falle al cargar la app.
protegerRegistros();

const manejador = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

export default {
  async fetch(request, env, ctx) {
    const nonce = generarNonce();
    const respuesta = await conFallas(
      lugarDe(request.url),
      anotarFallaDelServidor(env),
      (promesa) => ctx.waitUntil(promesa),
      () =>
        conConexion(
          request,
          async () =>
            (await frenarSiSePasa(request, env)) ??
            cerrarSiEstaSuspendida(
              request,
              await manejador(request, { cloudflare: { env, ctx }, nonce }),
              env,
            ),
        ),
    );
    return conEncabezadosDeSeguridad(respuesta, { nonce, ambiente: env.AMBIENTE });
  },
  async scheduled(tarea, env, ctx) {
    await conFallas(
      `tarea ${nombreDeTarea(tarea.cron)}`,
      anotarFallaDelServidor(env),
      (promesa) => ctx.waitUntil(promesa),
      () => correrTarea(tarea.cron, env),
    );
  },
} satisfies ExportedHandler<Env>;
