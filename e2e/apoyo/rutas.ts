import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

type Ruta = { path?: string; file: string; children?: Ruta[] };
export type Direccion = {
  /** Como está en routes.ts: "/candidato/vacantes/:id". */
  patron: string;
  /** Falso si contesta un archivo o datos. */
  esPantalla: boolean;
};

const APP = fileURLToPath(new URL("../../apps/web", import.meta.url));

/** Todas las direcciones de la app, leídas de la app: una nueva entra sola a las pruebas. */
export function rutasDeLaApp(): Direccion[] {
  const salida = execSync("pnpm exec react-router routes --json", { cwd: APP, encoding: "utf8" });
  const juntar = (rutas: Ruta[], antes = ""): Direccion[] =>
    rutas.flatMap((r) => {
      const aqui = r.path ? `${antes}/${r.path}` : antes;
      if (r.children) return juntar(r.children, aqui);
      return [{ patron: aqui || "/", esPantalla: r.file.endsWith(".tsx") }];
    });
  return juntar(JSON.parse(salida.slice(salida.indexOf("["))) as Ruta[]);
}
