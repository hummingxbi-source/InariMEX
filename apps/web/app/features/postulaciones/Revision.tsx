import { campoDeRespuesta } from "@inarimex/esquemas";
import { Tarjeta } from "@inarimex/ui";
import { Link } from "react-router";
import { PreguntaDeOpciones, SI_O_NO } from "./PreguntaDeOpciones";

// Piezas de la revisión antes de postularse (Parte A, RF-33 y RN-15).

/** Una pregunta de la empresa, de Sí o No. Nunca se dice qué respuesta espera (D-041). */
export function PreguntaSiNo({
  pregunta,
  error,
}: {
  pregunta: { id: string; texto: string };
  error?: string | undefined;
}) {
  return (
    <PreguntaDeOpciones
      nombre={campoDeRespuesta(pregunta.id)}
      texto={pregunta.texto}
      opciones={SI_O_NO}
      error={error}
    />
  );
}

/** RF-33 · Lo que la empresa recibe al enviar, y lo que todavía no ve (RN-29). */
export function LoQueRecibe({
  empresaNombre,
  preguntas,
  conVideo,
  cuentaGeneral,
}: {
  empresaNombre: string;
  preguntas: number;
  conVideo: boolean;
  cuentaGeneral: string | null;
}) {
  return (
    <Tarjeta className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-navy">Lo que recibirá {empresaNombre}</h2>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-ink-soft">
        <li>
          Tu CV.{" "}
          <Link to="/candidato/cv" className="font-semibold text-sky-600 hover:underline">
            Revisar mi CV
          </Link>
        </li>
        {preguntas > 0 && (
          <li>
            {preguntas === 1 ? "Tu respuesta a su pregunta." : `Tus ${preguntas} respuestas.`}
          </li>
        )}
        {conVideo && <li>Tu video. Lo ve hasta que pase tu postulación a revisión.</li>}
      </ul>
      <p className="text-sm text-ink-soft">
        Tu celular y tu correo no: los ve hasta que confirmes una entrevista.
      </p>
      {cuentaGeneral && (
        <p className="text-sm text-ink-soft">
          Esta vacante es de {cuentaGeneral}. Quien administra la cuenta general puede ver tu
          postulación.
        </p>
      )}
    </Tarjeta>
  );
}
