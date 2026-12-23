import { unir } from "@inarimex/ui";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { IconoCampana } from "../recorrido/iconos";

const EVENTO = "inarimex:avisos";

/** La lista ya se vio: la campana vuelve a contar. */
export function avisosVistos() {
  window.dispatchEvent(new Event(EVENTO));
}

/** El marco de empresa dibuja tres campanas y solo muestra una: comparten la misma consulta. */
let enCurso: Promise<number> | null = null;
function consultarCuantos() {
  enCurso ??= fetch("/avisos/cuantos")
    .then(async (r) => ((await r.json()) as { cuantos: number }).cuantos)
    .finally(() => {
      enCurso = null;
    });
  return enCurso;
}

/** RF-61 · Campana con cuántos avisos sin leer hay. Lleva a la lista. */
export function Campana({ fondo = "claro" }: { fondo?: "claro" | "oscuro" }) {
  const [cuantos, setCuantos] = useState(0);
  useEffect(() => {
    let vigente = true;
    async function contar() {
      try {
        const n = await consultarCuantos();
        if (vigente && Number.isInteger(n)) setCuantos(n);
      } catch {
        // Sin conexión: se queda como estaba.
      }
    }
    contar();
    window.addEventListener(EVENTO, contar);
    return () => {
      vigente = false;
      window.removeEventListener(EVENTO, contar);
    };
  }, []);

  const oscuro = fondo === "oscuro";
  const texto = cuantos > 9 ? "más de 9" : String(cuantos);
  return (
    <Link
      to="/avisos"
      aria-label={cuantos === 0 ? "Mis avisos" : `Mis avisos, ${texto} sin leer`}
      title="Mis avisos"
      className={unir(
        "relative flex size-11 shrink-0 items-center justify-center rounded-full print:hidden",
        oscuro
          ? "text-sky-200 hover:bg-navy-700 hover:text-paper-2"
          : "text-sky-600 hover:bg-sky-100 hover:text-navy",
      )}
    >
      <IconoCampana />
      {cuantos > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-no-cumple px-1 text-[11px] leading-none font-semibold text-paper-2 tabular-nums"
        >
          {cuantos > 9 ? "9+" : cuantos}
        </span>
      )}
    </Link>
  );
}
