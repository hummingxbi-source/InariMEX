import { useEffect, useState } from "react";

/** Cada cuánto se busca una versión nueva mientras la app sigue abierta. */
const REVISAR_CADA_MS = 60 * 60 * 1000;

/**
 * Registra /sw.js y avisa cuando hay una versión nueva esperando (RF-93).
 * `actualizar` activa la versión nueva y recarga: la cookie de sesión y los borradores
 * guardados en el dispositivo siguen ahí.
 */
export function useServiceWorker() {
  const [actualizar, setActualizar] = useState<(() => void) | null>(null);

  useEffect(() => {
    if (import.meta.env.DEV || !("serviceWorker" in navigator)) return;
    let cancelado = false;
    let intervalo: ReturnType<typeof setInterval> | undefined;

    void import("workbox-window").then(({ Workbox }) => {
      if (cancelado) return;
      const wb = new Workbox("/sw.js", { scope: "/" });

      wb.addEventListener("waiting", () => {
        setActualizar(() => () => {
          wb.addEventListener("controlling", () => window.location.reload());
          wb.messageSkipWaiting();
        });
      });

      void wb.register().then(() => {
        intervalo = setInterval(() => void wb.update(), REVISAR_CADA_MS);
      });
    });

    return () => {
      cancelado = true;
      clearInterval(intervalo);
    };
  }, []);

  return { hayVersionNueva: actualizar !== null, actualizar: actualizar ?? (() => {}) };
}
