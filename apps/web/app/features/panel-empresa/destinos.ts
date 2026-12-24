/**
 * Destinos del menú del panel de empresa (D-076). Salen del rol y de lo que ya existe: cada fase
 * agrega su renglón aquí (Postulantes, Entrevistas y Mensajes en la Fase 3; Talento y Headhunting
 * en la 4; Plan y facturas con los pagos). Nunca se muestra un destino que todavía no funciona.
 */
export type RolPanel = "dueno" | "encargado" | "reclutador";

export type ClaveDestino =
  | "inicio"
  | "vacantes"
  | "talento"
  | "headhunting"
  | "comparativo"
  | "cv-abiertos"
  | "seguridad"
  | "sucursales"
  | "equipo"
  | "perfil"
  | "verificacion"
  | "plan"
  | "pagos"
  | "mis-datos";

export type Destino = {
  clave: ClaveDestino;
  texto: string;
  /** Texto corto para el riel de tableta y la barra de celular. */
  corto: string;
  ruta: string;
  grupo: "contratar" | "empresa" | "cuenta";
};

const TODOS: (Destino & { roles: readonly RolPanel[] })[] = [
  {
    clave: "inicio",
    texto: "Inicio",
    corto: "Inicio",
    ruta: "/empresa",
    grupo: "contratar",
    roles: ["dueno", "encargado", "reclutador"],
  },
  {
    clave: "vacantes",
    texto: "Vacantes",
    corto: "Vacantes",
    ruta: "/empresa/vacantes",
    grupo: "contratar",
    roles: ["dueno", "encargado", "reclutador"],
  },
  {
    clave: "talento",
    texto: "Base de talentos",
    corto: "Talento",
    ruta: "/empresa/talento",
    grupo: "contratar",
    roles: ["dueno", "encargado", "reclutador"],
  },
  {
    clave: "headhunting",
    texto: "Headhunting",
    corto: "Headhunting",
    ruta: "/empresa/headhunting",
    grupo: "contratar",
    roles: ["dueno", "encargado"],
  },
  {
    clave: "seguridad",
    texto: "Seguridad",
    corto: "Seguridad",
    ruta: "/empresa/seguridad",
    grupo: "empresa",
    roles: ["dueno", "encargado"],
  },
  {
    clave: "comparativo",
    texto: "Comparativo",
    corto: "Comparativo",
    ruta: "/empresa/comparativo",
    grupo: "empresa",
    roles: ["dueno"],
  },
  {
    clave: "cv-abiertos",
    texto: "Quién abrió qué CV",
    corto: "CV abiertos",
    ruta: "/empresa/cv-abiertos",
    grupo: "empresa",
    roles: ["dueno"],
  },
  {
    clave: "sucursales",
    texto: "Sucursales",
    corto: "Sucursales",
    ruta: "/empresa/sucursales",
    grupo: "empresa",
    roles: ["dueno", "encargado"],
  },
  {
    clave: "equipo",
    texto: "Equipo",
    corto: "Equipo",
    ruta: "/empresa/equipo",
    grupo: "empresa",
    roles: ["dueno", "encargado"],
  },
  {
    clave: "perfil",
    texto: "Perfil",
    corto: "Perfil",
    ruta: "/empresa/perfil",
    grupo: "empresa",
    roles: ["dueno"],
  },
  {
    clave: "verificacion",
    texto: "Verificación",
    corto: "Verificación",
    ruta: "/empresa/verificacion",
    grupo: "empresa",
    roles: ["dueno"],
  },
  {
    clave: "plan",
    texto: "Tu plan",
    corto: "Plan",
    ruta: "/empresa/plan",
    grupo: "cuenta",
    roles: ["dueno"],
  },
  {
    clave: "pagos",
    texto: "Pagos y facturas",
    corto: "Pagos",
    ruta: "/empresa/pagos",
    grupo: "cuenta",
    roles: ["dueno"],
  },
  {
    clave: "mis-datos",
    texto: "Tus datos",
    corto: "Tus datos",
    ruta: "/empresa/mis-datos",
    grupo: "cuenta",
    roles: ["dueno", "encargado", "reclutador"],
  },
];

export function destinosDe(rol: RolPanel): Destino[] {
  return TODOS.filter((d) => d.roles.includes(rol)).map(({ roles: _, ...d }) => d);
}

/** En celular caben 4 destinos y "Más" (Material: de 3 a 5 en la barra inferior). */
export function repartirParaCelular(destinos: Destino[]): { barra: Destino[]; mas: Destino[] } {
  const principales = destinos.filter((d) => d.grupo !== "cuenta");
  const barra = principales.slice(0, 4);
  const mas = destinos.filter((d) => !barra.includes(d));
  return { barra, mas };
}

/** Qué destino está activo para una ruta: el más largo que la contiene. */
export function destinoActual(destinos: Destino[], ruta: string): ClaveDestino | null {
  let mejor: Destino | null = null;
  for (const d of destinos) {
    const coincide =
      d.ruta === "/empresa"
        ? ruta === "/empresa"
        : ruta === d.ruta || ruta.startsWith(`${d.ruta}/`);
    if (coincide && (!mejor || d.ruta.length > mejor.ruta.length)) mejor = d;
  }
  return mejor?.clave ?? null;
}

export const NOMBRE_DEL_ROL: Record<RolPanel, string> = {
  dueno: "Administras la cuenta",
  encargado: "Encargado de sucursal",
  reclutador: "Reclutador",
};
