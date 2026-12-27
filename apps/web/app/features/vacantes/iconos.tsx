import { Icono, type PropsIcono } from "@inarimex/ui";

// Íconos propios de la parte de empresas (RNF-04: nada de librerías). Trazo de 1.75 en 24, como los
// de packages/ui.

export const IconoSubir = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" />
    <path d="M4.5 15v2.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15" />
  </Icono>
);
export const IconoDocumento = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M6 5a1.5 1.5 0 0 1 1.5-1.5H14L18.5 8v11a1.5 1.5 0 0 1-1.5 1.5H7.5A1.5 1.5 0 0 1 6 19z" />
    <path d="M13.5 3.8V8.5h4.7M9 13h6M9 16.5h4" />
  </Icono>
);
export const IconoSucursal = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M4.5 10.5V19a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-8.5" />
    <path d="M3.5 8.5 5.3 4h13.4l1.8 4.5a2.8 2.8 0 0 1-5.6 0 2.9 2.9 0 0 1-5.8 0 2.8 2.8 0 0 1-5.6 0Z" />
    <path d="M10 20v-5h4v5" />
  </Icono>
);
export const IconoSucursales = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M3.5 20V7.5L9 4.5v15.5M9 9.5h10.5a1 1 0 0 1 1 1V20M2.5 20h19" />
    <path d="M13 13h1M16.5 13h1M13 16.5h1M16.5 16.5h1" />
  </Icono>
);
export const IconoUbicacion = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M12 20.5c4.3-4.2 6.5-7.5 6.5-10.3a6.5 6.5 0 0 0-13 0c0 2.8 2.2 6.1 6.5 10.3Z" />
    <circle cx="12" cy="10" r="2.4" />
  </Icono>
);
export const IconoPlan = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M4 7a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 7v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17z" />
    <path d="M4 9.5h16M7.5 14h4" />
  </Icono>
);
export const IconoHeadhunting = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="7.5" />
    <circle cx="12" cy="12" r="3.5" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
  </Icono>
);
export const IconoBuscarTalento = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="10.5" cy="9" r="4" />
    <path d="M4 19.5c.8-3 3.3-4.7 6.5-4.7 1 0 1.9.2 2.7.5" />
    <circle cx="16.5" cy="16" r="3" />
    <path d="m18.8 18.3 2.2 2.2" />
  </Icono>
);
export const IconoPersona = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 19.5c.9-3.5 3.5-5.3 7-5.3s6.1 1.8 7 5.3" />
  </Icono>
);
export const IconoCredencial = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <circle cx="8.5" cy="11" r="1.9" />
    <path d="M5.8 15.8c.4-1.4 1.4-2.1 2.7-2.1s2.3.7 2.7 2.1M14.5 10h3.5M14.5 13.5h3.5" />
  </Icono>
);
export const IconoMarca = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M12 4.5v4M12 8.5H6v3M12 8.5h6v3" />
    <rect x="9.5" y="2.8" width="5" height="3.6" rx="1" />
    <rect x="3.2" y="11.5" width="5.6" height="4.5" rx="1" />
    <rect x="15.2" y="11.5" width="5.6" height="4.5" rx="1" />
    <path d="M12 8.5v3" />
    <rect x="9.2" y="11.5" width="5.6" height="4.5" rx="1" />
  </Icono>
);
export const IconoChevron = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
  </Icono>
);
export const IconoReloj = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Icono>
);
export const IconoCorreo = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
    <path d="m4.5 7.5 7.5 5.5 7.5-5.5" />
  </Icono>
);

// Turnos
export const IconoManana = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M7.5 17a4.5 4.5 0 0 1 9 0M3 17h18M12 5v4M9.8 7 12 4.8 14.2 7M5.2 10.2l1.5 1.5M18.8 10.2l-1.5 1.5" />
  </Icono>
);
export const IconoTarde = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="3.8" />
    <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18" />
  </Icono>
);
export const IconoNoche = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7Z" />
  </Icono>
);
export const IconoMixto = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill="currentColor" stroke="none" opacity="0.25" />
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5v17" />
  </Icono>
);
export const IconoCalendario = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
    <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M13.5 14h3" />
  </Icono>
);
export const IconoDinero = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="3" y="6.5" width="18" height="11" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M6.5 12h.01M17.5 12h.01" />
  </Icono>
);
export const IconoMaletin = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
    <path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17M12 11.5v2" />
  </Icono>
);
export const IconoRequisitos = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="m4.5 7 1.5 1.5L8.5 6M4.5 15.5 6 17l2.5-2.5M12 7.5h7.5M12 16h7.5" />
  </Icono>
);
export const IconoVideo = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="3" y="6.5" width="12.5" height="11" rx="2" />
    <path d="m15.5 11 5-3v8l-5-3z" />
  </Icono>
);
export const IconoRegalo = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M5 11.5h14V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM4 8h16v3.5H4zM12 8v12M12 8c-1-3-5-4-5-1.8C7 7.5 9 8 12 8ZM12 8c1-3 5-4 5-1.8C17 7.5 15 8 12 8Z" />
  </Icono>
);
/** Equipo de la empresa: dos personas (menú del panel, D-076). */
export const IconoEquipo = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="9" cy="8.5" r="3" />
    <path d="M3.5 19c.7-3 2.8-4.6 5.5-4.6s4.8 1.6 5.5 4.6" />
    <path d="M15.5 5.8a3 3 0 0 1 0 5.4M17.5 14.6c1.6.6 2.6 2 3 4.4" />
  </Icono>
);
/** "Más" del menú en celular: tres puntos. */
export const IconoEscudo = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M12 3.5 19 6v5.5c0 4-2.8 7-7 9-4.2-2-7-5-7-9V6z" />
    <path d="m9 12 2 2 4-4" />
  </Icono>
);
export const IconoGrafica = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M4.5 4.5v15h15" />
    <path d="M8 16.5V11M12 16.5V7.5M16 16.5v-3.5" />
  </Icono>
);
export const IconoMasOpciones = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="5.5" cy="12" r="1.2" />
    <circle cx="12" cy="12" r="1.2" />
    <circle cx="18.5" cy="12" r="1.2" />
  </Icono>
);
