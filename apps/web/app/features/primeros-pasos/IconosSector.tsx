import type { Sector } from "@inarimex/esquemas";
import type { SVGProps } from "react";

// Íconos propios de cada sector (RNF-04: nada de librerías genéricas). Trazo 1.75 en 24.
const base = (props: SVGProps<SVGSVGElement>) => ({
  viewBox: "0 0 24 24",
  width: 28,
  height: 28,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  ...props,
});

const Salud = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M9.5 4.5h5v5h5v5h-5v5h-5v-5h-5v-5h5z" />
  </svg>
);

const Restaurantes = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M7 3.5v7.5a2 2 0 0 0 2 2v7.5" />
    <path d="M11 3.5v7.5a2 2 0 0 1-2 2" />
    <path d="M9 3.5v6" />
    <path d="M17 20.5V3.5c-2.2 1.2-3 3.6-3 6.5v3.5h3" />
  </svg>
);

const Escuelas = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M3.5 9 12 5l8.5 4-8.5 4z" />
    <path d="M7 10.8v4.4c1.4 1.4 3 2.1 5 2.1s3.6-.7 5-2.1v-4.4" />
    <path d="M20.5 9v5" />
  </svg>
);

export const ICONO_SECTOR: Record<Sector, (p: SVGProps<SVGSVGElement>) => React.JSX.Element> = {
  salud: Salud,
  restaurantes: Restaurantes,
  escuelas: Escuelas,
};
