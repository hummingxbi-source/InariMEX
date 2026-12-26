import { campoDeRespuesta } from "@inarimex/esquemas";
import { IconoAlerta, Tarjeta } from "@inarimex/ui";
import { useId } from "react";
import { Link } from "react-router";

// Piezas de la revisión antes de postularse (Parte A, RF-33 y RN-15).

/** Una pregunta de la empresa, de Sí o No. Nunca se dice qué respuesta espera (D-041). */
export function PreguntaSiNo({
  pregunta,
  error,
}: {
  pregunta: { id: string; texto: string };
  error?: string | undefined;
}) {
  const id = useId();
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? id : undefined}>
      <legend className="mb-2 text-navy">{pregunta.texto}</legend>
      <div className="grid grid-cols-2 gap-2">
        {(["si", "no"] as const).map((valor) => (
          <label
            key={valor}
            className="flex min-h-12 cursor-pointer items-center justify-center rounded-campo border border-mist bg-paper-2 font-semibold text-navy has-checked:border-navy has-checked:bg-sky-100 has-focus-visible:outline-3 has-focus-visible:outline-sky-500"
          >
            <input
              type="radio"
              name={campoDeRespuesta(pregunta.id)}
              value={valor}
              required
              className="sr-only"
            />
            {valor === "si" ? "Sí" : "No"}
          </label>
        ))}
      </div>
      {error && (
        <p id={id} className="flex items-center gap-1.5 text-sm font-semibold text-orange-texto">
          <IconoAlerta tamano={16} />
          {error}
        </p>
      )}
    </fieldset>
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
