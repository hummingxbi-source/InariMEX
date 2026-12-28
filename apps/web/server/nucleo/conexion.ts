import { AsyncLocalStorage } from "node:async_hooks";
import { ipDe } from "./limites";

// La conexión de quien hace la petición, para `clienteDeAuth` (D-176). Va en un contexto para que las
// tres partes no tengan que pasarla en cada llamada. Las tareas programadas no tienen.
const contexto = new AsyncLocalStorage<string | null>();

export const conConexion = <T>(request: Request, tarea: () => T): T =>
  contexto.run(ipDe(request), tarea);

export const conexionActual = (): string | null => contexto.getStore() ?? null;
