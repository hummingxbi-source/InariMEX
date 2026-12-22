type Opcion = { valor: "siempre" | "diario" | "nunca"; titulo: string; texto: string };

const PREGUNTAS: Record<
  "postulaciones" | "postulantes",
  { pregunta: string; opciones: Opcion[]; siempre: string }
> = {
  postulaciones: {
    pregunta: "¿Te avisamos cuando una empresa mueva tu postulación?",
    opciones: [
      {
        valor: "siempre",
        titulo: "Sí, avísame",
        texto: "Cuando la vean, te pasen a entrevista o sigan con otros perfiles.",
      },
      { valor: "nunca", titulo: "No", texto: "Lo ves al entrar a tus postulaciones." },
    ],
    siempre: "El comprobante al postularte y los correos de seguridad siempre te llegan.",
  },
  postulantes: {
    pregunta: "¿Cada cuánto te avisamos de postulantes nuevos?",
    opciones: [
      {
        valor: "siempre",
        titulo: "Conforme lleguen",
        texto: "El primero del día, enseguida. Los demás, juntos cada 2 horas.",
      },
      {
        valor: "diario",
        titulo: "Una vez al día",
        texto: "Un solo correo a las 8 de la mañana, si llegó alguien.",
      },
      { valor: "nunca", titulo: "Nunca", texto: "Los ves al entrar a tus vacantes." },
    ],
    siempre:
      "Los correos de seguridad, de tu equipo y de vacantes por vencer o sin atender siempre te llegan.",
  },
};

/** RF-62 · Las opciones de la categoría que le toca a la cuenta. */
export function OpcionesDeAvisos({
  categoria,
  frecuencia,
}: {
  categoria: keyof typeof PREGUNTAS;
  frecuencia: Opcion["valor"];
}) {
  const { pregunta, opciones, siempre } = PREGUNTAS[categoria];
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-semibold text-navy">{pregunta}</legend>
        {opciones.map((opcion) => (
          <label
            key={opcion.valor}
            className="flex cursor-pointer gap-3 rounded-campo border border-mist bg-paper-2 p-4 has-checked:border-navy has-checked:bg-sky-100 has-focus-visible:outline-3 has-focus-visible:outline-sky-500"
          >
            <input
              type="radio"
              name="frecuencia"
              value={opcion.valor}
              defaultChecked={opcion.valor === frecuencia}
              className="mt-1 size-5 shrink-0 accent-navy focus-visible:outline-none"
            />
            <span className="flex flex-col gap-1">
              <span className="font-semibold text-navy">{opcion.titulo}</span>
              <span className="text-ink-soft">{opcion.texto}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="text-ink-soft">{siempre}</p>
    </div>
  );
}
