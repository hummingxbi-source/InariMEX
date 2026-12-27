import { useEffect, useRef } from "react";

type ApiTurnstile = {
  render: (elemento: HTMLElement, opciones: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: ApiTurnstile;
  }
}

const URL_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let cargando: Promise<void> | null = null;

function cargarScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  cargando ??= new Promise((resolver, rechazar) => {
    const script = document.createElement("script");
    script.src = URL_SCRIPT;
    script.async = true;
    script.onload = () => resolver();
    script.onerror = () => {
      cargando = null;
      rechazar(new Error("No cargó Turnstile"));
    };
    document.head.appendChild(script);
  });
  return cargando;
}

type Props = {
  llave: string;
  /** Cambia cada vez que el servidor responde: el token ya se gastó y hay que pedir otro. */
  reiniciarCon?: unknown;
  error?: string | undefined;
};

/**
 * Verificación de persona de Cloudflare (ARQUITECTURA 9.1). Agrega al formulario el campo
 * `cf-turnstile-response`, que el servidor valida.
 */
export function Turnstile({ llave, reiniciarCon, error }: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    cargarScript()
      .then(() => {
        if (cancelado || !contenedor.current || !window.turnstile) return;
        id.current = window.turnstile.render(contenedor.current, {
          sitekey: llave,
          language: "es",
          theme: "light",
          size: "flexible",
        });
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
      if (id.current) window.turnstile?.remove(id.current);
      id.current = null;
    };
  }, [llave]);

  useEffect(() => {
    if (reiniciarCon && id.current) window.turnstile?.reset(id.current);
  }, [reiniciarCon]);

  return (
    <div className="flex min-h-[65px] flex-col gap-1.5">
      <div ref={contenedor} />
      {error && (
        <p role="alert" className="text-sm font-semibold text-orange-texto">
          {error}
        </p>
      )}
    </div>
  );
}
