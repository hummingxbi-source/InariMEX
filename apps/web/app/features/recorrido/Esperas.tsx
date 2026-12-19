import { unir } from "@inarimex/ui";
import { type ReactNode, useEffect, useState } from "react";
import { useNavigation } from "react-router";
import { Zorro } from "./Zorro";

// Identidad del zorro en las esperas (docs/IDENTIDAD.md). La colita es el símbolo de
// "algo está pasando". Los trazos de la "a" y su colita son los del logo de inarimex.com.
const TRAZO_A =
  "M 380.343 233.437 C 355.042 233.437 337.316 250.843 337.316 276.140 C 337.316 303.015 354.582 316.656 373.640 317.015 C 374.800 315.242 376.156 312.578 379.906 311.304 C 379.906 311.304 375.421 311.140 374.425 308.277 C 374.425 308.277 376.367 304.167 380.539 304.75 C 376.902 303.449 376.925 300.296 376.644 299.082 C 363.25 298.617 355.976 289.253 355.976 275.585 C 355.976 261.570 366.164 251.324 380.183 251.324 C 394.203 251.324 405.656 264.113 405.656 278.132 L 405.156 302.187 L 405.156 315.136 L 422.722 315.136 L 422.722 275.980 C 422.722 250.359 405.320 233.437 380.343 233.437";
const TRAZO_COLITA =
  "M 384.679 305.265 C 380.019 302.902 379.097 299.132 379.097 299.132 C 390.363 299.132 397.921 292.679 400.726 282.871 C 403.414 288.851 403.015 298.984 401.621 302.187 C 397.816 311.867 388.5 317.015 376.632 317.015 C 376.632 317.015 378.730 312.765 383.917 310.406 L 383.917 310.410 C 383.917 310.410 378.867 309.589 377.5 308.085 C 377.5 308.085 380.832 304.738 384.679 305.265";

/** La "a" de InariMex se dibuja y luego su colita blanca, en ciclo. */
export function ColitaA({ className }: { className?: string }) {
  return (
    <svg viewBox="330 226 100 98" aria-hidden="true" className={unir("colita-a", className)}>
      <path className="colita-a-trazo" pathLength={1} d={TRAZO_A} />
      <path className="colita-a-cola" pathLength={1} d={TRAZO_COLITA} />
    </svg>
  );
}

/** Punta blanca de la colita, para el final de una barra de avance. */
export function PuntaColita({ className }: { className?: string }) {
  return (
    <svg viewBox="372 278 36 42" aria-hidden="true" className={className}>
      <path
        d={TRAZO_COLITA}
        fill="#FFFFFF"
        stroke="#1C3561"
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Espera media: la "a" dibujándose con un texto corto. */
export function EsperaColita({ texto = "Un momento…" }: { texto?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3" role="status">
      <ColitaA className="w-20" />
      <p className="text-navy">{texto}</p>
    </div>
  );
}

/** Espera larga: el zorro te habla mientras termina (mueve la colita). */
export function EsperaZorro({ texto = "Ahorita te lo preparo" }: { texto?: ReactNode }) {
  return (
    <div className="flex items-end gap-3" role="status">
      <Zorro className="w-16 shrink-0" moverCola />
      <p className="rounded-tarjeta border border-mist bg-paper-2 px-4 py-3 text-navy">
        {texto}
        <span className="puntos-espera" aria-hidden="true">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </p>
    </div>
  );
}

/**
 * Lo que ves mientras llega la siguiente pantalla, según cuánto tarde:
 * enseguida la barrita naranja arriba; después de 1.2 s, la "a" dibujándose; y después de 3.5 s,
 * el zorro te habla. Así las esperas cortas no distraen y las largas se sienten acompañadas.
 */
export function EsperaNavegacion() {
  const cargando = useNavigation().state !== "idle";
  const [fase, setFase] = useState<"barra" | "colita" | "zorro">("barra");

  useEffect(() => {
    if (!cargando) {
      setFase("barra");
      return;
    }
    const t1 = window.setTimeout(() => setFase("colita"), 1200);
    const t2 = window.setTimeout(() => setFase("zorro"), 3500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [cargando]);

  if (!cargando) return null;
  return (
    <>
      <div className="barra-cargando" role="progressbar" aria-label="Cargando" />
      {fase !== "barra" && (
        <div className="capa-espera">{fase === "colita" ? <EsperaColita /> : <EsperaZorro />}</div>
      )}
    </>
  );
}
