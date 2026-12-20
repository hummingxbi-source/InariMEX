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

/**
 * El mismo paisaje, bajito, para las cabeceras de empresa (D-072). Va por capas para que los volcanes
 * salgan completos y del mismo tamaño en cualquier ancho: los cerros y la arboleda se estiran; los
 * volcanes no. Mide 96 px de alto en celular y 120 en pantallas grandes.
 */
export function PaisajeBajo() {
  const capa = "absolute bottom-0 left-0 w-full min-w-[900px] object-cover object-top";
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <img
        src="/paisaje/cordillera-noche-alto.webp"
        srcSet="/paisaje/cordillera-noche-alto.webp 1440w, /paisaje/cordillera-noche-alto@2x.webp 2880w"
        sizes="max(100vw, 900px)"
        width={1440}
        height={180}
        alt=""
        decoding="async"
        className={unir(capa, "h-[88px] opacity-70 sm:h-[108px]")}
      />
      <img
        src="/paisaje/volcanes-noche.webp"
        width={1023}
        height={300}
        alt=""
        decoding="async"
        className="absolute right-[max(-1rem,calc(50%-34rem))] bottom-3 w-[330px] max-w-none sm:bottom-2 sm:w-[500px]"
      />
      <img
        src="/paisaje/colina-1-alto.webp"
        srcSet="/paisaje/colina-1-alto.webp 1440w, /paisaje/colina-1-alto@2x.webp 2880w"
        sizes="max(100vw, 900px)"
        width={1440}
        height={104}
        alt=""
        decoding="async"
        className={unir(capa, "h-12 sm:h-[58px]")}
      />
    </div>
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
