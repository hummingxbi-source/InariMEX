import { MODALIDADES_ENTREVISTA, MOTIVOS_DESCARTE, type MotivoDescarte } from "@inarimex/esquemas";
import { Aviso, Boton, unir } from "@inarimex/ui";
import { Form, useNavigation } from "react-router";

// Fase 3 · Piezas de la pantalla de un postulante (Parte B, RF-41 a RF-43 y RF-115). Tono sobrio y
// solo la paleta. Cada forma manda un `intent` a la misma action de la ruta.

export const NOMBRE_MOTIVO_DESCARTE: Record<MotivoDescarte, string> = {
  no_cumple_requisito: "No cumple un requisito de la vacante",
  experiencia_insuficiente: "Experiencia insuficiente para el puesto",
  horario: "Horario o disponibilidad",
  sueldo_fuera_de_rango: "Sueldo esperado fuera del rango",
  distancia: "Distancia",
  no_respondio: "No respondió",
  no_se_presento: "No se presentó a la entrevista",
  ya_no_le_interesa: "Ya no le interesa",
  vacante_cubierta: "La vacante se cubrió con otra persona",
  otro: "Otro",
};

const NOMBRE_MODALIDAD: Record<(typeof MODALIDADES_ENTREVISTA)[number], string> = {
  presencial: "En la sucursal",
  llamada: "Llamada",
  videollamada: "Videollamada",
};

type EstadoEntrevista =
  | "propuesta"
  | "confirmada"
  | "cambio_pedido"
  | "cancelada"
  | "realizada"
  | "no_se_presento";

const ENTREVISTA: Record<EstadoEntrevista, { texto: string; clase: string }> = {
  propuesta: { texto: "Esperando que confirme", clase: "bg-sky-100 text-navy" },
  confirmada: { texto: "Confirmada", clase: "bg-navy text-paper-2" },
  cambio_pedido: { texto: "Pidió otro horario", clase: "bg-orange-100 text-orange-texto" },
  cancelada: { texto: "Cancelada", clase: "border border-mist text-ink-muted" },
  realizada: { texto: "Realizada", clase: "bg-sky-200 text-navy" },
  no_se_presento: { texto: "No se presentó", clase: "border border-mist text-ink-muted" },
};

const ordinal = (n: number) =>
  ["Primera", "Segunda", "Tercera", "Cuarta", "Quinta"][n - 1] ?? `Entrevista ${n}`;

const fechaHora = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Mexico_City",
  }).format(new Date(iso));

/** El valor "YYYY-MM-DDTHH:mm" (hora del centro de México) para el mínimo de datetime-local. */
function minDatetimeLocal(): string {
  const dentroDeUnaHora = new Date(Date.now() + 60 * 60 * 1000);
  const partes = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Mexico_City",
  }).formatToParts(dentroDeUnaHora);
  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "00";
  return `${p("year")}-${p("month")}-${p("day")}T${p("hour")}:${p("minute")}`;
}

const etiquetaCampo = "font-medium text-navy";
const campoTexto =
  "rounded-campo border border-mist bg-paper-2 px-3 py-2 text-navy focus-visible:outline-3 focus-visible:outline-sky-500";

// --- Respuestas de descarte (RF-41) ---

export function RespuestasDescarte({
  cumple,
  respuestas,
}: {
  cumple: boolean | null;
  respuestas: { pregunta: string; respuesta: boolean }[];
}) {
  if (cumple === null && respuestas.length === 0) return null;
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold text-navy">Preguntas de descarte</h2>
        {cumple !== null && (
          <span
            className={unir(
              "rounded-full px-2.5 py-0.5 text-sm font-medium",
              cumple ? "bg-navy text-paper-2" : "border border-mist text-ink-muted",
            )}
          >
            {cumple ? "Cumple" : "No cumple"}
          </span>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {respuestas.map((r) => (
          <li key={r.pregunta} className="flex items-start justify-between gap-3 text-ink-soft">
            <span>{r.pregunta}</span>
            <span className="shrink-0 font-medium text-navy">{r.respuesta ? "Sí" : "No"}</span>
          </li>
        ))}
      </ul>
      {cumple === false && (
        <p className="text-sm text-ink-muted">
          Tú decides: "No cumple" no la descarta. El candidato nunca sabe que no cumplió.
        </p>
      )}
    </section>
  );
}

// --- Video de presentación (RF-41, RN-16) ---

export function VideoPresentacion({ uid }: { uid: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold text-navy">Video de presentación</h2>
      <p className="text-ink-soft">Grabó un video respondiendo tu pregunta.</p>
      <a
        href={`https://iframe.videodelivery.net/${uid}`}
        target="_blank"
        rel="noreferrer noopener"
        className={unir(
          "inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-boton px-4 font-semibold",
          "bg-navy text-paper-2 hover:bg-navy-700",
        )}
      >
        Ver video
      </a>
    </section>
  );
}

// --- Notas internas (RF-41, EMPRESA-CIERRE 4.4) ---

export function NotasInternas({
  notas,
}: {
  notas: { id: string; texto: string; autor: string | null; mia: boolean; fecha: string }[];
}) {
  const navegacion = useNavigation();
  const guardando =
    navegacion.state === "submitting" && navegacion.formData?.get("intent") === "nota";
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold text-navy">Notas del equipo</h2>
      <p className="text-sm text-ink-muted">
        Solo las ve tu equipo. Escribe hechos del proceso: son datos del candidato y tiene derecho a
        pedirlos.
      </p>
      {notas.length > 0 && (
        <ul className="flex flex-col gap-2">
          {notas.map((n) => (
            <li key={n.id} className="rounded-campo border border-mist bg-paper p-3">
              <p className="whitespace-pre-line text-ink-soft">{n.texto}</p>
              <div className="mt-1 flex items-center justify-between gap-2 text-sm text-ink-muted">
                <span>
                  {n.autor ?? "Alguien del equipo"} · {n.fecha}
                </span>
                {n.mia && (
                  <Form method="post">
                    <input type="hidden" name="intent" value="borrar_nota" />
                    <input type="hidden" name="notaId" value={n.id} />
                    <button
                      type="submit"
                      className="text-orange-texto underline-offset-4 hover:underline"
                    >
                      Borrar
                    </button>
                  </Form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Form method="post" className="flex flex-col gap-2">
        <input type="hidden" name="intent" value="nota" />
        <label className="flex flex-col gap-1.5">
          <span className="sr-only">Nueva nota</span>
          <textarea
            name="texto"
            rows={2}
            maxLength={1000}
            required
            placeholder="Ej. Llegó puntual a la llamada, pide turno fijo."
            className={campoTexto}
          />
        </label>
        <Boton type="submit" variante="contorno" cargando={guardando} className="self-start">
          Agregar nota
        </Boton>
      </Form>
    </section>
  );
}

// --- Entrevistas (RF-43) ---

type EntrevistaUI = {
  id: string;
  numero: number;
  modalidad: (typeof MODALIDADES_ENTREVISTA)[number];
  iniciaEn: string;
  duracionMin: number;
  enlace: string | null;
  quienRecibe: string | null;
  indicaciones: string | null;
  estado: EstadoEntrevista;
  respuesta: string | null;
  cambiosHorario: number;
};

function UnaEntrevista({ e }: { e: EntrevistaUI }) {
  const activa = ["propuesta", "confirmada", "cambio_pedido"].includes(e.estado);
  const info = ENTREVISTA[e.estado];
  return (
    <li className="rounded-campo border border-mist bg-paper p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-navy">{ordinal(e.numero)} entrevista</span>
        <span className={unir("rounded-full px-2.5 py-0.5 text-sm font-medium", info.clase)}>
          {info.texto}
        </span>
      </div>
      <p className="mt-1 text-ink-soft">
        {fechaHora(e.iniciaEn)} · {e.duracionMin} min · {NOMBRE_MODALIDAD[e.modalidad]}
      </p>
      {e.modalidad === "videollamada" && e.enlace && (
        <p className="mt-1 truncate text-sm text-sky-600">{e.enlace}</p>
      )}
      {e.quienRecibe && <p className="mt-1 text-sm text-ink-muted">Con: {e.quienRecibe}</p>}
      {e.respuesta && (
        <p className="mt-1 text-sm text-orange-texto">El candidato escribió: {e.respuesta}</p>
      )}
      {activa && (
        <div className="mt-3 flex flex-wrap gap-2">
          {e.cambiosHorario < 2 && (
            <details className="flex flex-col">
              <summary className="min-h-11 cursor-pointer text-sm font-medium text-sky-600">
                Cambiar horario
              </summary>
              <Form method="post" className="mt-2 flex flex-wrap items-end gap-2">
                <input type="hidden" name="intent" value="reprogramar" />
                <input type="hidden" name="entrevistaId" value={e.id} />
                <input
                  type="datetime-local"
                  name="iniciaEn"
                  required
                  min={minDatetimeLocal()}
                  className={campoTexto}
                />
                <Boton type="submit" variante="contorno">
                  Proponer
                </Boton>
              </Form>
            </details>
          )}
          <Form method="post">
            <input type="hidden" name="intent" value="terminar" />
            <input type="hidden" name="entrevistaId" value={e.id} />
            <input type="hidden" name="estado" value="cancelada" />
            <button
              type="submit"
              className="min-h-11 text-sm font-medium text-orange-texto underline-offset-4 hover:underline"
            >
              Cancelar
            </button>
          </Form>
          {e.estado === "confirmada" && (
            <>
              <Form method="post">
                <input type="hidden" name="intent" value="terminar" />
                <input type="hidden" name="entrevistaId" value={e.id} />
                <input type="hidden" name="estado" value="realizada" />
                <button
                  type="submit"
                  className="min-h-11 text-sm font-medium text-sky-600 underline-offset-4 hover:underline"
                >
                  Marcar realizada
                </button>
              </Form>
              <Form method="post">
                <input type="hidden" name="intent" value="terminar" />
                <input type="hidden" name="entrevistaId" value={e.id} />
                <input type="hidden" name="estado" value="no_se_presento" />
                <button
                  type="submit"
                  className="min-h-11 text-sm font-medium text-ink-muted underline-offset-4 hover:underline"
                >
                  No se presentó
                </button>
              </Form>
            </>
          )}
        </div>
      )}
    </li>
  );
}

export function Entrevistas({
  entrevistas,
  sucursalDeLaVacante,
}: {
  entrevistas: EntrevistaUI[];
  sucursalDeLaVacante: string | null;
}) {
  const navegacion = useNavigation();
  const agendando =
    navegacion.state === "submitting" && navegacion.formData?.get("intent") === "agendar";
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold text-navy">Entrevistas</h2>
      {entrevistas.length > 0 && (
        <ul className="flex flex-col gap-3">
          {entrevistas.map((e) => (
            <UnaEntrevista key={e.id} e={e} />
          ))}
        </ul>
      )}
      <details className="flex flex-col">
        <summary className="min-h-11 cursor-pointer font-medium text-sky-600">
          {entrevistas.length > 0 ? "Agendar otra entrevista" : "Agendar entrevista"}
        </summary>
        <Form method="post" className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="intent" value="agendar" />
          <fieldset className="flex flex-col gap-1.5">
            <legend className={etiquetaCampo}>¿Cómo será?</legend>
            <div className="flex flex-wrap gap-2">
              {MODALIDADES_ENTREVISTA.map((m, i) => (
                <label
                  key={m}
                  className="flex cursor-pointer items-center gap-2 rounded-campo border border-mist bg-paper-2 px-3 py-2 text-navy has-checked:border-navy has-checked:bg-sky-100"
                >
                  <input
                    type="radio"
                    name="modalidad"
                    value={m}
                    defaultChecked={i === 0}
                    className="accent-navy"
                  />
                  {NOMBRE_MODALIDAD[m]}
                  {m === "presencial" && sucursalDeLaVacante ? ` (${sucursalDeLaVacante})` : ""}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1.5">
            <span className={etiquetaCampo}>Fecha y hora</span>
            <input
              type="datetime-local"
              name="iniciaEn"
              required
              min={minDatetimeLocal()}
              className={campoTexto}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={etiquetaCampo}>Duración</span>
            <select name="duracionMin" defaultValue="30" className={campoTexto}>
              <option value="15">15 minutos</option>
              <option value="30">30 minutos</option>
              <option value="45">45 minutos</option>
              <option value="60">1 hora</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={etiquetaCampo}>Enlace de la videollamada</span>
            <input
              type="url"
              name="enlace"
              placeholder="Solo si es videollamada (Meet, Zoom o Teams)"
              className={campoTexto}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={etiquetaCampo}>¿Con quién llega? (opcional)</span>
            <input
              type="text"
              name="quienRecibe"
              maxLength={120}
              placeholder="Ej. Pregunta por Laura en recepción"
              className={campoTexto}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={etiquetaCampo}>Indicaciones (opcional)</span>
            <textarea name="indicaciones" rows={2} maxLength={500} className={campoTexto} />
          </label>
          <p className="text-sm text-ink-muted">
            Le llega un correo para confirmar o pedir otro horario. Verás su celular y su correo
            cuando confirme.
          </p>
          <Boton type="submit" variante="secundario" cargando={agendando} className="self-start">
            Agendar entrevista
          </Boton>
        </Form>
      </details>
    </section>
  );
}

// --- Hilo de mensajes (RF-115) ---

export function Hilo({
  mensajes,
}: {
  mensajes: {
    id: string;
    mio: boolean;
    autorRol: "candidato" | "empresa";
    texto: string;
    alertaContacto: boolean;
    hora: string;
  }[];
}) {
  const navegacion = useNavigation();
  const enviando =
    navegacion.state === "submitting" && navegacion.formData?.get("intent") === "mensaje";
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold text-navy">Mensajes</h2>
      {mensajes.length === 0 ? (
        <p className="text-ink-soft">
          Todavía no hay mensajes. Escríbele para resolver dudas antes de la entrevista.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {mensajes.map((m) => (
            <li
              key={m.id}
              className={unir("flex flex-col gap-0.5", m.mio ? "items-end" : "items-start")}
            >
              <span
                className={unir(
                  "max-w-[85%] rounded-2xl px-3.5 py-2",
                  m.mio ? "bg-navy text-paper-2" : "bg-sky-100 text-navy",
                )}
              >
                {m.texto}
              </span>
              <span className="text-xs text-ink-muted">{m.hora}</span>
              {m.alertaContacto && (
                <span className="text-xs text-orange-texto">
                  Por seguridad, el contacto se comparte al confirmar la entrevista.
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <Aviso tono="info">
        No compartas teléfonos ni correos aquí. El contacto se abre al confirmar una entrevista.
      </Aviso>
      <Form method="post" className="flex flex-col gap-2">
        <input type="hidden" name="intent" value="mensaje" />
        <label className="flex flex-col gap-1.5">
          <span className="sr-only">Escribe un mensaje</span>
          <textarea
            name="texto"
            rows={2}
            maxLength={2000}
            required
            placeholder="Escribe un mensaje…"
            className={campoTexto}
          />
        </label>
        <Boton type="submit" variante="secundario" cargando={enviando} className="self-start">
          Enviar
        </Boton>
      </Form>
    </section>
  );
}

// --- Descartar con motivo (RF-42) ---

export function FormDescartar() {
  const navegacion = useNavigation();
  const descartando =
    navegacion.state === "submitting" && navegacion.formData?.get("intent") === "descartar";
  return (
    <details className="flex flex-col gap-3 border-t border-mist pt-4">
      <summary className="flex min-h-11 cursor-pointer items-center font-medium text-orange-texto">
        Descartar
      </summary>
      <Form method="post" className="mt-3 flex flex-col gap-3">
        <input type="hidden" name="intent" value="descartar" />
        <p className="text-ink-soft">
          Verá que la empresa siguió con otros perfiles. Ya no se puede deshacer.
        </p>
        <label className="flex flex-col gap-1.5">
          <span className={etiquetaCampo}>Motivo (solo para tu equipo, opcional)</span>
          <select name="motivo" defaultValue="" className={campoTexto}>
            <option value="">Sin especificar</option>
            {MOTIVOS_DESCARTE.map((m) => (
              <option key={m} value={m}>
                {NOMBRE_MOTIVO_DESCARTE[m]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={etiquetaCampo}>Mensaje para el candidato (opcional)</span>
          <textarea name="nota" rows={2} maxLength={500} className={campoTexto} />
        </label>
        <Boton type="submit" variante="contorno" cargando={descartando} className="self-start">
          Descartar a esta persona
        </Boton>
      </Form>
    </details>
  );
}
