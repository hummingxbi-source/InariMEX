import { Aviso, clasesBoton, unir } from "@inarimex/ui";
import { Form, Link, useNavigation } from "react-router";
import { AreaTexto } from "../formularios/AreaTexto";
import { EsperaColita } from "../recorrido/Esperas";
import { Compartir } from "./Compartir";
import {
  AVISO_AL_CONFIRMAR,
  cuandoEs,
  duracion,
  type EntrevistaDelCandidato,
  type MomentoDeEntrevista,
  NOMBRE_MODALIDAD,
  textoParaCompartir,
} from "./entrevista-textos";

// RF-43 y RF-99 · Las entrevistas de una postulación: cuándo, dónde y con quién; confirmar, pedir otra
// hora o cancelar, y los avisos para ir con cuidado (D-182).

const MOMENTO: Record<MomentoDeEntrevista, { nombre: string; punto: string }> = {
  por_confirmar: { nombre: "Falta que confirmes", punto: "bg-orange" },
  confirmada: { nombre: "Confirmada", punto: "bg-cumple" },
  espera_otra_hora: { nombre: "Pediste otro horario", punto: "bg-sky-500" },
  en_pausa: { nombre: "En pausa", punto: "bg-mist" },
  cancelada: { nombre: "Cancelada", punto: "bg-mist" },
  paso: { nombre: "Ya pasó", punto: "bg-mist" },
};

const RESUMEN =
  "flex min-h-11 cursor-pointer items-center font-semibold text-sky-600 [&::-webkit-details-marker]:hidden";

function Dato({ nombre, children }: { nombre: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-ink-muted">{nombre}</dt>
      <dd className="text-navy">{children}</dd>
    </div>
  );
}

function Respuesta({
  entrevistaId,
  respuesta,
  children,
}: {
  entrevistaId: string;
  respuesta: "confirmada" | "cambio_pedido" | "cancelada";
  children: React.ReactNode;
}) {
  return (
    <Form method="post" preventScrollReset className="flex flex-col gap-3">
      <input type="hidden" name="intent" value="entrevista" />
      <input type="hidden" name="entrevistaId" value={entrevistaId} />
      <input type="hidden" name="respuesta" value={respuesta} />
      {children}
    </Form>
  );
}

function UnaEntrevista({
  e,
  puesto,
  empresa,
  principal,
  enviando,
}: {
  e: EntrevistaDelCandidato;
  puesto: string;
  empresa: string;
  /** Solo la próxima por confirmar lleva el botón naranja. */
  principal: boolean;
  enviando: boolean;
}) {
  const momento = MOMENTO[e.momento];
  const terminada = e.momento === "cancelada" || e.momento === "paso";
  const activa = !terminada && e.momento !== "en_pausa";
  const enlace = e.enlace?.startsWith("https://") ? e.enlace : null;
  return (
    <li className="flex flex-col gap-4 rounded-tarjeta border border-mist bg-paper-2 p-4">
      <div className="flex flex-col gap-1">
        <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy">
          <span aria-hidden="true" className={unir("size-2 rounded-full", momento.punto)} />
          {momento.nombre}
        </p>
        <h3
          className={unir(
            "text-xl leading-tight font-semibold",
            terminada ? "text-ink-soft" : "text-navy",
          )}
        >
          {cuandoEs(e.iniciaEn)}
        </h3>
        <p className="text-sm text-ink-soft">
          Hora del centro de México · {duracion(e.duracionMin)}
        </p>
      </div>

      {e.momento === "en_pausa" && (
        <Aviso tono="error">
          <strong>Esta entrevista está en pausa.</strong> No vayas hasta que te avisemos, aunque la
          empresa te lo pida.
        </Aviso>
      )}

      {activa && (
        <>
          <dl className="flex flex-col gap-3">
            <Dato nombre="Empresa">{empresa}</Dato>
            <Dato nombre="Cómo es">{NOMBRE_MODALIDAD[e.modalidad]}</Dato>
            {e.domicilio && (
              <Dato nombre="Dónde">
                {e.sucursal && <span className="block font-semibold">{e.sucursal}</span>}
                {e.domicilio}
                {e.domicilioVerificado && (
                  <span className="block text-sm text-cumple">
                    InariMex ya revisó este domicilio
                  </span>
                )}
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.domicilio)}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex min-h-11 items-center self-start font-semibold text-sky-600 hover:underline"
                >
                  Ver en el mapa
                </a>
              </Dato>
            )}
            {e.modalidad === "videollamada" && (
              <Dato nombre="Enlace">
                {enlace ? (
                  <a
                    href={enlace}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex min-h-11 items-center break-all text-sky-600 underline underline-offset-4"
                  >
                    {enlace}
                  </a>
                ) : (
                  "La empresa todavía no lo agrega."
                )}
              </Dato>
            )}
            {e.modalidad === "llamada" && (
              <Dato nombre="Teléfono">Te llaman al celular de tu cuenta.</Dato>
            )}
            {e.quienRecibe && <Dato nombre="Quién te recibe">{e.quienRecibe}</Dato>}
            {e.indicaciones && (
              <Dato nombre="Indicaciones">
                <span className="whitespace-pre-line">{e.indicaciones}</span>
              </Dato>
            )}
          </dl>

          {e.momento === "por_confirmar" && (
            <Respuesta entrevistaId={e.id} respuesta="confirmada">
              <button
                type="submit"
                className={clasesBoton(principal ? "principal" : "contorno", true)}
                disabled={enviando}
              >
                Confirmo
              </button>
              <p className="text-sm text-ink-soft">{AVISO_AL_CONFIRMAR}</p>
            </Respuesta>
          )}
          {e.momento === "espera_otra_hora" && (
            <p className="text-ink-soft">
              La empresa te va a proponer otra hora. Mientras, no vayas a esta.
            </p>
          )}

          {e.momento !== "espera_otra_hora" && (
            <Compartir texto={textoParaCompartir(e, puesto, empresa)} />
          )}

          <div className="flex flex-col">
            {e.momento !== "espera_otra_hora" && e.puedePedirCambio && (
              <details className="open:pb-3">
                <summary className={RESUMEN}>Necesito otro horario</summary>
                <Respuesta entrevistaId={e.id} respuesta="cambio_pedido">
                  <AreaTexto
                    etiqueta="¿Cuándo puedes? (opcional)"
                    ayuda="Por ejemplo: entre semana, después de las 3."
                    name="nota"
                    rows={2}
                    maximo={300}
                  />
                  <button
                    type="submit"
                    className={clasesBoton("secundario", true)}
                    disabled={enviando}
                  >
                    Pedir otro horario
                  </button>
                </Respuesta>
              </details>
            )}
            <details className="open:pb-1">
              <summary className={RESUMEN}>Cancelar entrevista</summary>
              <Respuesta entrevistaId={e.id} respuesta="cancelada">
                <p className="text-ink-soft">
                  Le avisamos a la empresa. Tu postulación sigue en su proceso.
                </p>
                <button
                  type="submit"
                  className={clasesBoton("secundario", true)}
                  disabled={enviando}
                >
                  Sí, cancelarla
                </button>
              </Respuesta>
            </details>
          </div>
        </>
      )}
    </li>
  );
}

const AVISO: Record<"ya_cambio" | "en_pausa", string> = {
  ya_cambio: "Esta entrevista cambió mientras la veías. Revisa cómo quedó.",
  en_pausa: "Esta entrevista está en pausa, así que por ahora no se puede contestar. No vayas.",
};

export function Entrevistas({
  entrevistas,
  puesto,
  empresa,
  vacanteId,
  aviso,
}: {
  entrevistas: EntrevistaDelCandidato[];
  puesto: string;
  empresa: string;
  vacanteId: string;
  aviso: "ya_cambio" | "en_pausa" | null;
}) {
  const navegacion = useNavigation();
  const enviando =
    navegacion.state !== "idle" && navegacion.formData?.get("intent") === "entrevista";
  if (entrevistas.length === 0) return null;
  const proxima = entrevistas.find((e) => e.momento === "por_confirmar")?.id;
  const hayPendientes = entrevistas.some((e) => e.momento !== "cancelada" && e.momento !== "paso");
  return (
    <section aria-labelledby="entrevistas" className="flex flex-col gap-3">
      <h2 id="entrevistas" className="text-lg font-semibold text-navy">
        {entrevistas.length === 1 ? "Tu entrevista" : "Tus entrevistas"}
      </h2>
      {aviso && <Aviso tono="info">{AVISO[aviso]}</Aviso>}
      {enviando && <EsperaColita texto="Avisándole a la empresa…" />}
      <ul className="flex flex-col gap-3">
        {entrevistas.map((e) => (
          <UnaEntrevista
            key={e.id}
            e={e}
            puesto={puesto}
            empresa={empresa}
            principal={e.id === proxima}
            enviando={enviando}
          />
        ))}
      </ul>
      {hayPendientes && (
        <div className="flex flex-col gap-1 rounded-tarjeta bg-sky-100 p-4 text-ink-soft">
          <p className="font-semibold text-navy">Nadie te puede cobrar por una entrevista.</p>
          <p>
            Si te piden dinero, documentos originales o te citan en otro lugar, no vayas y{" "}
            <Link
              to={`/reportar/vacante/${vacanteId}`}
              className="font-semibold text-sky-600 underline underline-offset-4"
            >
              repórtalo
            </Link>
            .
          </p>
          <p>
            Línea Nacional contra la Trata:{" "}
            <a
              href="tel:8005533000"
              className="inline-flex min-h-11 items-center font-semibold text-sky-600 underline underline-offset-4"
            >
              800 5533 000
            </a>
          </p>
        </div>
      )}
    </section>
  );
}
