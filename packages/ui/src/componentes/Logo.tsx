import { unir } from "../unir";

export type PropsLogo = {
  /** "claro" para fondos papel, "oscuro" para fondos navy. */
  fondo?: "claro" | "oscuro";
  className?: string;
  /** Sin la "a" con colita (solo el nombre), para espacios muy chicos. */
  soloTexto?: boolean;
};

// Trazos de la "a" con colita del logo de inarimex.com (los mismos de las esperas y el ícono).
const TRAZO_A =
  "M 380.343 233.437 C 355.042 233.437 337.316 250.843 337.316 276.140 C 337.316 303.015 354.582 316.656 373.640 317.015 C 374.800 315.242 376.156 312.578 379.906 311.304 C 379.906 311.304 375.421 311.140 374.425 308.277 C 374.425 308.277 376.367 304.167 380.539 304.75 C 376.902 303.449 376.925 300.296 376.644 299.082 C 363.25 298.617 355.976 289.253 355.976 275.585 C 355.976 261.570 366.164 251.324 380.183 251.324 C 394.203 251.324 405.656 264.113 405.656 278.132 L 405.156 302.187 L 405.156 315.136 L 422.722 315.136 L 422.722 275.980 C 422.722 250.359 405.320 233.437 380.343 233.437";
const TRAZO_COLITA =
  "M 384.679 305.265 C 380.019 302.902 379.097 299.132 379.097 299.132 C 390.363 299.132 397.921 292.679 400.726 282.871 C 403.414 288.851 403.015 298.984 401.621 302.187 C 397.816 311.867 388.5 317.015 376.632 317.015 C 376.632 317.015 378.730 312.765 383.917 310.406 L 383.917 310.410 C 383.917 310.410 378.867 309.589 377.5 308.085 C 377.5 308.085 380.832 304.738 384.679 305.265";

/**
 * La "a" de InariMex con la punta de la colita blanca: el símbolo de la marca (como el ícono de
 * la app). Colores fijos en atributos `fill` (sin estilos en línea, por la CSP).
 */
export function SimboloA({
  fondo = "claro",
  className,
}: {
  fondo?: "claro" | "oscuro";
  className?: string;
}) {
  return (
    <svg viewBox="334 230 92 90" aria-hidden="true" className={unir("h-[1.2em] w-auto", className)}>
      <path d={TRAZO_A} fill="#F3842E" />
      <path
        d={TRAZO_COLITA}
        fill="#FFFFFF"
        stroke={fondo === "oscuro" ? "#0F1F3D" : "#1C3561"}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Logotipo: la "a" con colita acompañando el nombre. */
export function Logo({ fondo = "claro", className, soloTexto = false }: PropsLogo) {
  return (
    <span
      role="img"
      aria-label="InariMex"
      className={unir(
        "inline-flex items-center gap-[0.3em] text-2xl font-semibold tracking-tight",
        className,
      )}
    >
      {!soloTexto && <SimboloA fondo={fondo} />}
      <span aria-hidden="true" className="inline-flex">
        <span className={fondo === "oscuro" ? "text-paper" : "text-navy"}>Inari</span>
        <span className="text-orange">MEX</span>
      </span>
    </span>
  );
}
