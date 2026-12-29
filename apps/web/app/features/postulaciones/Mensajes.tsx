import { Aviso, clasesBoton, unir } from "@inarimex/ui";
import { useEffect } from "react";
import { Form, useNavigation } from "react-router";
import { AreaTexto } from "../formularios/AreaTexto";
import { mensajesLeidos } from "./sin-leer";

// RF-115 · Los mensajes con la empresa, en la postulación (D-183).

export type Mensaje = {
  id: string;
  mio: boolean;
  texto: string;
  alertaContacto: boolean;
  fecha: string;
};

const horaCorta = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

function Globo({ m, empresa }: { m: Mensaje; empresa: string }) {
  return (
    <li className={unir("flex flex-col gap-1", m.mio ? "items-end" : "items-start")}>
      <p
        className={unir(
          "max-w-[85%] rounded-tarjeta px-4 py-2.5 whitespace-pre-line wrap-anywhere",
          m.mio ? "bg-navy text-paper-2" : "bg-sky-100 text-navy",
        )}
      >
        <span className="sr-only">{m.mio ? "Tú: " : `${empresa}: `}</span>
        {m.texto}
      </p>
      <span className="text-xs text-ink-muted">{horaCorta.format(new Date(m.fecha))}</span>
      {m.alertaContacto && (
        <span className="max-w-[85%] text-sm text-orange-texto">
          {m.mio
            ? "Por seguridad, el contacto se comparte al confirmar la entrevista."
            : "No compartas tu número antes de confirmar una entrevista."}
        </span>
      )}
    </li>
  );
}

export function Mensajes({
  mensajes,
  empresa,
  cerrado,
  error,
}: {
  mensajes: Mensaje[];
  empresa: string;
  /** Por qué ya no se puede escribir; null si se puede. */
  cerrado: string | null;
  error: string | null;
}) {
  const navegacion = useNavigation();
  const enviando = navegacion.state !== "idle" && navegacion.formData?.get("intent") === "mensaje";
  const ultimo = mensajes.at(-1)?.id;
  // El servidor los marcó como leídos al abrir: la pestaña vuelve a contar.
  // biome-ignore lint/correctness/useExhaustiveDependencies: también cuando llega otro mensaje
  useEffect(mensajesLeidos, [ultimo]);
  if (cerrado && mensajes.length === 0) return null;
  return (
    <section id="mensajes" aria-labelledby="titulo-mensajes" className="flex flex-col gap-3">
      <h2 id="titulo-mensajes" className="text-lg font-semibold text-navy">
        Mensajes con la empresa
      </h2>
      {mensajes.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {mensajes.map((m) => (
            <Globo key={m.id} m={m} empresa={empresa} />
          ))}
        </ul>
      ) : (
        <p className="text-ink-soft">Escríbele a la empresa si tienes una duda.</p>
      )}
      {cerrado ? (
        <Aviso tono="info">{cerrado}</Aviso>
      ) : (
        // key: al enviarse, el formulario se arma de nuevo y el texto queda vacío.
        <Form
          key={ultimo ?? "nuevo"}
          method="post"
          preventScrollReset
          className="flex flex-col gap-3"
        >
          <input type="hidden" name="intent" value="mensaje" />
          <AreaTexto
            etiqueta="Tu mensaje"
            ayuda="No mandes dinero ni documentos por aquí."
            name="texto"
            rows={3}
            maximo={2000}
            required
            error={error ?? undefined}
          />
          <button type="submit" className={clasesBoton("secundario", true)} disabled={enviando}>
            {enviando ? "Enviando…" : "Enviar mensaje"}
          </button>
        </Form>
      )}
    </section>
  );
}
