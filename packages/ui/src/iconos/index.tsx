import { Icono, type PropsIcono } from "./Icono";

export { Icono, type PropsIcono } from "./Icono";

export function IconoOjo(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M2.5 12c2.2-4.2 5.4-6.3 9.5-6.3s7.3 2.1 9.5 6.3c-2.2 4.2-5.4 6.3-9.5 6.3S4.7 16.2 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Icono>
  );
}

export function IconoOjoCerrado(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M4 9.5c2 2.6 4.7 3.9 8 3.9s6-1.3 8-3.9" />
      <path d="m6.2 12.4-1.7 2.3M12 13.4v2.9M17.8 12.4l1.7 2.3" />
    </Icono>
  );
}

export function IconoAlerta(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M12 3.5 21 19.5H3L12 3.5Z" />
      <path d="M12 10v4" />
      <circle cx="12" cy="16.8" r="0.4" fill="currentColor" />
    </Icono>
  );
}

export function IconoInfo(props: PropsIcono) {
  return (
    <Icono {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5" />
      <circle cx="12" cy="8" r="0.4" fill="currentColor" />
    </Icono>
  );
}

export function IconoListo(props: PropsIcono) {
  return (
    <Icono {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.3 12.2 2.5 2.5 4.9-5" />
    </Icono>
  );
}

export function IconoPalomita(props: PropsIcono) {
  return (
    <Icono strokeWidth={2.25} {...props}>
      <path pathLength={1} d="m5.5 12.5 4.2 4.2 8.8-9" />
    </Icono>
  );
}

export function IconoCerrar(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
    </Icono>
  );
}

export function IconoFlecha(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M4.5 12h15M13.5 6l6 6-6 6" />
    </Icono>
  );
}

export function IconoRegresar(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M19.5 12h-15M10.5 6l-6 6 6 6" />
    </Icono>
  );
}
