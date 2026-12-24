// Velocidad y errores de visitas reales (RNF-10, RNF-53, D-126). Se manda la pantalla y el número:
// ni la dirección, ni quién es, ni su dispositivo.

/** Por visita. Un error en un ciclo no debe mandar miles. */
const TOPE_ERRORES = 5;
const mandados = new Set<string>();

const mandar = (cuerpo: object) => navigator.sendBeacon("/api/medicion", JSON.stringify(cuerpo));

/** "routes/candidato/vacantes" → "candidato/vacantes". */
export const nombreDePantalla = (id: string | undefined) =>
  (id ?? "root").replace(/^routes\//, "").slice(0, 80);

/** Archivo nuestro, renglón y columna donde falló, o null si no fue en nuestro código. */
export function dondeFallo(pila: string | undefined, origen: string): string | null {
  for (const renglon of pila?.split("\n") ?? []) {
    const [, lugar] = renglon.split(origen);
    const archivo = lugar && /^\/assets\/[\w.-]+:\d+:\d+/.exec(lugar)?.[0];
    if (archivo) return archivo;
  }
  return null;
}

/** `soloNuestros`: ignora lo que falla en una extensión del navegador. */
export function anotarError(error: unknown, ruta: string, soloNuestros = false): void {
  const texto = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  const donde = dondeFallo(error instanceof Error ? error.stack : undefined, location.origin);
  // Sin señal todo falla, y tampoco se podría mandar.
  if ((soloNuestros && !donde) || !navigator.onLine) return;
  if (mandados.size >= TOPE_ERRORES || mandados.has(texto)) return;
  mandados.add(texto);
  mandar({ ruta, error: { texto: texto.slice(0, 2000), donde } });
}

/** Empieza a medir esta visita. `ruta` dice la pantalla que se ve en ese momento. */
export function medir(ruta: () => string): () => void {
  const alFallar = (e: ErrorEvent) => anotarError(e.error, ruta(), true);
  const alRechazar = (e: PromiseRejectionEvent) => anotarError(e.reason, ruta(), true);
  window.addEventListener("error", alFallar);
  window.addEventListener("unhandledrejection", alRechazar);

  // La velocidad es la de la pantalla con la que abrió la app.
  const primera = ruta();
  const medidas = new Map<string, number>();
  const alOcultar = () => {
    if (document.visibilityState !== "hidden" || medidas.size === 0) return;
    mandar({ ruta: primera, medidas: [...medidas].map(([que, valor]) => ({ que, valor })) });
    medidas.clear();
  };
  let seguir = true;
  // Aparte y al final, para no hacer más lento lo que se mide.
  import("web-vitals")
    .then(({ onCLS, onINP, onLCP }) => {
      if (!seguir) return;
      const vistas = new Set<string>();
      const guardar = ({ name, value }: { name: string; value: number }) => {
        // Una vez por visita: si la persona va y vuelve, el valor se corrige y se contaría doble.
        if (vistas.has(name)) return;
        vistas.add(name);
        medidas.set(name, value);
      };
      onLCP(guardar);
      onINP(guardar);
      onCLS(guardar);
      // Después de las suyas: cuando se oculta la página, primero se cierran las medidas.
      document.addEventListener("visibilitychange", alOcultar);
    })
    .catch(() => {
      // Sin medir también se puede usar la app.
    });

  return () => {
    seguir = false;
    window.removeEventListener("error", alFallar);
    window.removeEventListener("unhandledrejection", alRechazar);
    document.removeEventListener("visibilitychange", alOcultar);
  };
}
