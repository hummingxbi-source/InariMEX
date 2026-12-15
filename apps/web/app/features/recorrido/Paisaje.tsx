import { unir } from "@inarimex/ui";
import { Zorro } from "./Zorro";

/**
 * Paisaje de la marca: los volcanes de noche del cierre de inarimex.com (docs/IDENTIDAD.md, D-014).
 * Es la misma imagen de la landing (Landing-InariMex, assets/img/paisaje/cierre-noche), servida
 * desde /paisaje. Decorativo: aria-hidden y sin texto alternativo.
 */
export function PaisajeVolcanes({ className }: { className?: string }) {
  return (
    <img
      src="/paisaje/cierre-noche.webp"
      srcSet="/paisaje/cierre-noche.webp 1440w, /paisaje/cierre-noche@2x.webp 2880w"
      sizes="100vw"
      width={1440}
      height={520}
      alt=""
      aria-hidden="true"
      decoding="async"
      className={unir(
        "pointer-events-none absolute bottom-0 left-0 w-full object-cover",
        className,
      )}
    />
  );
}

/** Estrellas fijas del cielo de noche, como en la landing. Las posiciones viven en el CSS. */
export function Estrellas() {
  return (
    <div className="estrellas pointer-events-none absolute inset-0" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: lista fija y decorativa
        <i key={i} />
      ))}
    </div>
  );
}

/**
 * El zorro cae del cielo, rebota al aterrizar (con su sombra y un poco de polvo) y luego se queda
 * respirando y moviendo la colita. Con "reducir movimiento" aparece quieto.
 */
export function ZorroQueCae({ className }: { className?: string }) {
  return (
    <div className={unir("zorro-escena relative", className)} aria-hidden="true">
      <span className="zorro-sombra" />
      <span className="zorro-polvo">
        <i className="polvo" />
        <i className="polvo" />
        <i className="polvo" />
      </span>
      <div className="zorro-cae">
        <div className="zorro-vigila">
          <Zorro moverCola className="w-full" />
        </div>
      </div>
    </div>
  );
}
