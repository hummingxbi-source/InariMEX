import { Tarjeta } from "@inarimex/ui";
import { useState } from "react";
import { Link } from "react-router";
import { ZorroDice } from "../recorrido/Zorro";
import { type Opcion, PreguntaDeOpciones, SI_O_NO } from "./PreguntaDeOpciones";

// RF-101 · La encuesta después de la entrevista (D-193). Las preguntas y sus respuestas están decididas
// en SEGURIDAD-EMPRESAS, sección 5: si cambian, cambian ahí primero.

export type CualEncuesta = "entrevista" | "respuesta";

export const QUIEN_LA_VE =
  "Solo la ve el equipo de InariMex. La empresa nunca sabe qué contestaste.";

const SE_HIZO: Opcion<"si" | "empresa_no_llego" | "no_fui">[] = [
  { valor: "si", texto: "Sí" },
  { valor: "empresa_no_llego", texto: "La empresa no llegó" },
  { valor: "no_fui", texto: "Yo no fui" },
];

type Errores = Record<string, string> | undefined;

/** Las seis. Las otras cinco salen cuando dice que sí se hizo. */
export function PreguntasDeEntrevista({ errores }: { errores: Errores }) {
  const [seHizo, setSeHizo] = useState<string | null>(null);
  return (
    <>
      <PreguntaDeOpciones
        nombre="seHizo"
        texto="¿Se hizo la entrevista?"
        opciones={SE_HIZO}
        error={errores?.seHizo}
        apiladas
        alElegir={setSeHizo}
      />
      {seHizo === "si" && (
        <>
          <PreguntaDeOpciones
            nombre="comoSeAcordo"
            texto="¿Fue en el lugar o por el medio acordado?"
            opciones={SI_O_NO}
            error={errores?.comoSeAcordo}
          />
          <PreguntaDeOpciones
            nombre="comoSeAnuncio"
            texto="¿El puesto y el sueldo eran como se anunciaron?"
            opciones={[
              { valor: "si", texto: "Sí" },
              { valor: "cambio_algo", texto: "Cambió algo" },
              { valor: "no", texto: "No" },
            ]}
            error={errores?.comoSeAnuncio}
          />
          <PreguntaDeOpciones
            nombre="conRespeto"
            texto="¿Te trataron con respeto?"
            opciones={[
              { valor: "si", texto: "Sí" },
              { valor: "mas_o_menos", texto: "Más o menos" },
              { valor: "no", texto: "No" },
            ]}
            error={errores?.conRespeto}
          />
          <PreguntaDeOpciones
            nombre="pidieronDinero"
            texto="¿Te pidieron dinero o quedarse con tus documentos?"
            opciones={SI_O_NO}
            error={errores?.pidieronDinero}
          />
          <PreguntaDeOpciones
            nombre="seSintioSeguro"
            texto="¿Te sentiste seguro o segura?"
            opciones={SI_O_NO}
            error={errores?.seSintioSeguro}
          />
        </>
      )}
    </>
  );
}

/** El aviso en el Inicio y en la postulación. No es urgente: sin fondo naranja. */
export function AvisoEncuesta({
  postulacionId,
  empresa,
  cual,
}: {
  postulacionId: string;
  empresa: string;
  cual: CualEncuesta;
}) {
  return (
    <Link
      to={`/candidato/postulaciones/${postulacionId}/encuesta`}
      className="presionable flex min-h-11 flex-col rounded-tarjeta border border-mist bg-paper-2 p-4 text-navy"
    >
      <span className="leading-snug font-semibold">
        {cual === "entrevista"
          ? `¿Cómo te fue en tu entrevista con ${empresa}?`
          : `¿${empresa} te dio una respuesta?`}
      </span>
      <span className="text-sm text-ink-soft">
        {cual === "entrevista" ? "Cuéntanos en menos de un minuto." : "Es una sola pregunta."}
      </span>
    </Link>
  );
}

/** Después de contestar. "revision": algo de lo que contó ya está en la cola de InariMex. */
export function GraciasPorContestar({ como }: { como: "gracias" | "revision" }) {
  if (como === "gracias") {
    return <ZorroDice>¡Gracias por contarnos! Así cuidamos a quien viene después de ti.</ZorroDice>;
  }
  return (
    <Tarjeta className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold text-navy">Gracias por contarnos</h2>
      <p className="text-ink-soft">
        El equipo de InariMex va a revisar lo que pasó. La empresa no sabe que fuiste tú.
      </p>
      <p className="text-ink-soft">
        Si estás en peligro, llama al{" "}
        <a
          href="tel:911"
          className="inline-flex min-h-11 items-center font-semibold text-sky-600 underline underline-offset-4"
        >
          911
        </a>
        . Línea Nacional contra la Trata:{" "}
        <a
          href="tel:8005533000"
          className="inline-flex min-h-11 items-center font-semibold text-sky-600 underline underline-offset-4"
        >
          800 5533 000
        </a>
        .
      </p>
    </Tarjeta>
  );
}
