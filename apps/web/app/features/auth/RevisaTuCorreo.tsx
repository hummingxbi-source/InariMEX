import { Aviso, Boton, unir } from "@inarimex/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Form, Link, useNavigation } from "react-router";
import { AvisoZorro, Zorro } from "../recorrido/Zorro";

/** Abre la bandeja de su correo si lo conocemos (Gmail u Outlook); si no, nada. */
export function bandejaDe(correo: string): { nombre: string; url: string } | null {
  const dominio = correo.split("@")[1]?.toLowerCase() ?? "";
  if (dominio === "gmail.com" || dominio === "googlemail.com") {
    return { nombre: "Gmail", url: "https://mail.google.com/mail/u/0/#search/inarimex" };
  }
  if (
    ["hotmail.com", "outlook.com", "live.com", "msn.com", "outlook.es", "hotmail.es"].includes(
      dominio,
    )
  ) {
    return { nombre: "Outlook", url: "https://outlook.live.com/mail/0/" };
  }
  if (dominio === "yahoo.com" || dominio === "yahoo.com.mx") {
    return { nombre: "Yahoo", url: "https://mail.yahoo.com/" };
  }
  return null;
}

const ESPERA_REENVIO = 30;

/**
 * Después de crear la cuenta: el zorro te dice a dónde llegó el correo y escribes el código de
 * 6 números ahí mismo, sin perder dónde ibas. El botón del correo sigue sirviendo como respaldo.
 */
export function RevisaTuCorreo({
  correo,
  errorCodigo,
  error,
  reenviado,
  corregir,
  titulo = "Te mandé un código",
  texto,
  confirmar = "Confirmar y seguir",
  reenviar,
  ocultos = {},
}: {
  correo: string;
  errorCodigo?: string | undefined;
  error?: string | undefined;
  reenviado: boolean;
  corregir: string;
  titulo?: string;
  /** En vez de "Llegó a… y seguimos con tu CV". */
  texto?: ReactNode;
  confirmar?: string;
  /** A dónde ir por otro código. Sin esto se reenvía desde aquí. */
  reenviar?: string;
  /** Lo que debe viajar junto con el código. */
  ocultos?: Record<string, string>;
}) {
  const navegacion = useNavigation();
  const intento = navegacion.formData?.get("intento");
  const confirmando = navegacion.state !== "idle" && intento === "codigo";
  const reenviando = navegacion.state !== "idle" && intento === "reenviar";
  const [codigo, setCodigo] = useState("");
  const [espera, setEspera] = useState(ESPERA_REENVIO);
  const formulario = useRef<HTMLFormElement>(null);
  const bandeja = bandejaDe(correo);

  // Cuenta regresiva para reenviar (y se reinicia cada vez que se reenvía).
  useEffect(() => {
    if (reenviado) setEspera(ESPERA_REENVIO);
  }, [reenviado]);
  useEffect(() => {
    if (espera <= 0) return;
    const reloj = window.setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => window.clearTimeout(reloj);
  }, [espera]);

  // Código equivocado: el campo vibra como los demás campos con error y queda listo para
  // escribir de nuevo (se selecciona). Va por cada intento, aunque el mensaje sea el mismo.
  const campo = useRef<HTMLInputElement>(null);
  const estabaConfirmando = useRef(false);
  useEffect(() => {
    const termino = estabaConfirmando.current && !confirmando;
    estabaConfirmando.current = confirmando;
    if (!termino || !errorCodigo || !campo.current) return;
    campo.current.focus();
    campo.current.select();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    campo.current.animate(
      [0, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 280, easing: "ease-out" },
    );
  }, [confirmando, errorCodigo]);

  // Con los 6 números completos se confirma solo: un toque menos.
  const alEscribir = (texto: string) => {
    const limpio = texto.replace(/\D/g, "").slice(0, 6);
    setCodigo(limpio);
    if (limpio.length === 6 && !confirmando) {
      window.setTimeout(() => formulario.current?.requestSubmit(), 120);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="zorro-asoma flex flex-col items-center gap-4 text-center">
        <SobreConZorro />
        <h1 className="text-3xl font-semibold">{titulo}</h1>
        <p className="text-lg text-ink-soft">
          {texto ?? (
            <>
              Llegó a <strong className="break-all text-navy">{correo}</strong>. Escríbelo aquí y
              seguimos con tu CV.
            </>
          )}
        </p>
      </header>

      {error && <Aviso tono="error">{error}</Aviso>}
      {reenviado && !error && (
        <AvisoZorro>Listo, te mandé otro código. Usa el más nuevo.</AvisoZorro>
      )}

      <Form method="post" ref={formulario} className="flex flex-col gap-4">
        <input type="hidden" name="intento" value="codigo" />
        <input type="hidden" name="correo" value={correo} />
        {Object.entries(ocultos).map(([nombre, valor]) => (
          <input key={nombre} type="hidden" name={nombre} value={valor} />
        ))}
        <label htmlFor="codigo" className="text-sm font-medium text-ink-soft">
          Código de 6 números
        </label>
        <input
          ref={campo}
          id="codigo"
          name="codigo"
          value={codigo}
          onChange={(e) => alEscribir(e.currentTarget.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          aria-invalid={errorCodigo ? true : undefined}
          aria-describedby={errorCodigo ? "codigo-error" : undefined}
          placeholder="000000"
          className={unir(
            "min-h-16 w-full rounded-campo border-2 bg-paper-2 text-center font-mono text-3xl tracking-[0.5em] text-navy tabular-nums",
            "placeholder:text-mist focus:border-navy focus:outline-none focus:ring-3 focus:ring-sky-200",
            errorCodigo ? "border-orange-texto" : "border-mist",
          )}
        />
        {errorCodigo && (
          <p id="codigo-error" className="text-sm text-orange-texto">
            {errorCodigo}
          </p>
        )}
        <Boton type="submit" anchoCompleto cargando={confirmando} disabled={codigo.length < 6}>
          {confirmar}
        </Boton>
      </Form>

      {bandeja && (
        <a
          href={bandeja.url}
          target="_blank"
          rel="noopener noreferrer"
          className="boton-toque inline-flex min-h-11 items-center justify-center rounded-campo border border-mist px-5 font-semibold text-navy hover:border-sky-300"
        >
          Abrir {bandeja.nombre}
        </a>
      )}

      <div className="flex flex-col gap-3 border-t border-mist pt-5 text-ink-soft">
        <p>¿No llega? Revisa en spam o promociones. Puede tardar un par de minutos.</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {reenviar ? (
            <Link
              to={reenviar}
              className="min-h-11 content-center font-medium text-sky-600 underline-offset-4 hover:underline"
            >
              Pedir otro código
            </Link>
          ) : (
            <Form method="post">
              <input type="hidden" name="intento" value="reenviar" />
              <input type="hidden" name="correo" value={correo} />
              <button
                type="submit"
                disabled={espera > 0 || reenviando}
                className="min-h-11 font-medium text-sky-600 underline-offset-4 hover:underline disabled:text-ink-muted disabled:no-underline"
              >
                {espera > 0
                  ? `Reenviar en ${espera} s`
                  : reenviando
                    ? "Enviando…"
                    : "Reenviar código"}
              </button>
            </Form>
          )}
          <Link
            to={corregir}
            className="min-h-11 content-center text-sky-600 underline-offset-4 hover:underline"
          >
            Me equivoqué de correo
          </Link>
        </div>
      </div>
    </div>
  );
}

/** El zorro asomándose detrás de un sobre (paleta de la marca, sin estilos en línea). */
function SobreConZorro() {
  return (
    <div className="relative h-40 w-36" aria-hidden="true">
      <Zorro className="absolute top-0 left-1/2 w-20 -translate-x-1/2" moverCola />
      <svg viewBox="0 0 120 80" aria-hidden="true" className="absolute bottom-0 left-0 w-full">
        <rect
          x="4"
          y="10"
          width="112"
          height="66"
          rx="8"
          fill="#FBF8F2"
          stroke="#1C3561"
          strokeWidth="3"
        />
        <path
          d="M6 14 L60 50 L114 14"
          fill="none"
          stroke="#1C3561"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="98" cy="62" r="8" fill="#F3842E" />
      </svg>
    </div>
  );
}
