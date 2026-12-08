import { unir } from "../unir";

export type PropsLogo = {
  /** "claro" para fondos papel, "oscuro" para fondos navy. */
  fondo?: "claro" | "oscuro";
  className?: string;
};

/**
 * Logotipo en texto. PENDIENTE: sustituir por el SVG de la landing (la "a" con colita)
 * cuando tengamos acceso al repo Landing-InariMex. Las pantallas no cambian.
 */
export function Logo({ fondo = "claro", className }: PropsLogo) {
  return (
    <span
      role="img"
      aria-label="InariMex"
      className={unir("inline-flex text-2xl font-semibold tracking-tight", className)}
    >
      <span aria-hidden="true" className={fondo === "oscuro" ? "text-paper" : "text-navy"}>
        Inari
      </span>
      <span aria-hidden="true" className="text-orange">
        MEX
      </span>
    </span>
  );
}
