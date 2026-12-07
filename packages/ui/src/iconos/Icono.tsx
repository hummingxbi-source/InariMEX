import type { ReactNode, SVGProps } from "react";

export type PropsIcono = Omit<SVGProps<SVGSVGElement>, "children"> & {
  /** Texto para lector de pantalla. Sin él, el ícono es decorativo. */
  titulo?: string;
  tamano?: number;
};

/**
 * Base de los íconos propios (RNF-04: nada de librerías genéricas).
 * Trazo de 1.75 px, puntas redondeadas, cuadrícula de 24.
 */
export function Icono({
  titulo,
  tamano = 24,
  children,
  ...props
}: PropsIcono & { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={titulo ? "img" : undefined}
      aria-hidden={titulo ? undefined : true}
      aria-label={titulo}
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}
