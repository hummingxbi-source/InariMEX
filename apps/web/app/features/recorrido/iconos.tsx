import type { SVGProps } from "react";

// Íconos propios de la barra de pestañas (RNF-04: nada de íconos genéricos de librería).
// Trazo de 1.75 en una cuadrícula de 24, mismo estilo que los de packages/ui.
// PENDIENTE (C): pasarlos a packages/ui/iconos si C los aprueba.

const base = (props: SVGProps<SVGSVGElement>) => ({
  viewBox: "0 0 24 24",
  width: 24,
  height: 24,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  ...props,
});

export const IconoCasa = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M4 11.5 12 5l8 6.5" />
    <path d="M6.5 10v9h11v-9" />
    <path d="M10.5 19v-4.5h3V19" />
  </svg>
);

export const IconoMaletin = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <rect x="3.5" y="7.5" width="17" height="11.5" rx="2" />
    <path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5" />
    <path d="M3.5 12.5h17" />
  </svg>
);

export const IconoLista = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M9 7h11M9 12h11M9 17h7" />
    <circle cx="5" cy="7" r="1" />
    <circle cx="5" cy="12" r="1" />
    <circle cx="5" cy="17" r="1" />
  </svg>
);

export const IconoCv = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <rect x="5" y="3.5" width="14" height="17" rx="2" />
    <circle cx="12" cy="9.5" r="2.25" />
    <path d="M8.5 16c.6-1.6 1.9-2.5 3.5-2.5s2.9.9 3.5 2.5" />
  </svg>
);

export const IconoCompartir = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M12 3.5v11" />
    <path d="M8 7.5 12 3.5l4 4" />
    <path d="M7 10.5H6a1.5 1.5 0 0 0-1.5 1.5v6.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V12a1.5 1.5 0 0 0-1.5-1.5h-1" />
  </svg>
);

export const IconoMas = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M12 8.5v7M8.5 12h7" />
  </svg>
);

/** Avisos: una campana. */
export const IconoCampana = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4.5 1.75 6 1.75 6H4.75s1.75-1.5 1.75-6Z" />
    <path d="M10 19a2.1 2.1 0 0 0 4 0" />
  </svg>
);

/** Salir: una puerta con la flecha hacia afuera. */
export const IconoSalir = (p: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M14 4.5H7.5a1.5 1.5 0 0 0-1.5 1.5v12a1.5 1.5 0 0 0 1.5 1.5H14" />
    <path d="M11 12h9" />
    <path d="m16.5 8.5 3.5 3.5-3.5 3.5" />
  </svg>
);
