import { type PreguntaDescarte, palabraDescarteEn } from "@inarimex/esquemas";
import { Campo, unir } from "@inarimex/ui";
import { useId, useState } from "react";

const MAX = 5;

/**
 * Preguntas de descarte de Sí o No (RF-102). La empresa elige la respuesta que busca; al candidato
 * nunca se le dice que no cumplió (la respuesta esperada no sale de aquí). El filtro de palabras
 * avisa y sugiere, pero no bloquea: por ley no se puede pedir edad, sexo, estado civil ni embarazo.
 * Se envían como JSON en un campo oculto para que cada renglón conserve su respuesta.
 */
export function PreguntasDescarte({ iniciales }: { iniciales: PreguntaDescarte[] }) {
  const [lista, setLista] = useState<PreguntaDescarte[]>(iniciales);
  const idAyuda = useId();

  const cambiar = (i: number, cambios: Partial<PreguntaDescarte>) =>
    setLista((antes) => antes.map((p, j) => (j === i ? { ...p, ...cambios } : p)));
  const quitar = (i: number) => setLista((antes) => antes.filter((_, j) => j !== i));
  const agregar = () =>
    setLista((antes) =>
      antes.length < MAX ? [...antes, { texto: "", respuestaEsperada: true }] : antes,
    );

  // Solo se mandan las que tienen texto; el servidor vuelve a revisar.
  const paraEnviar = lista
    .map((p) => ({ texto: p.texto.trim(), respuestaEsperada: p.respuestaEsperada }))
    .filter((p) => p.texto !== "");

  return (
    <section className="flex flex-col gap-4">
      <input type="hidden" name="preguntas" value={JSON.stringify(paraEnviar)} />

      <p id={idAyuda} className="rounded-campo bg-sky-100 px-4 py-3 text-sm text-pretty text-navy">
        Por ley no puedes pedir edad, sexo, estado civil ni embarazo. Sí puedes preguntar si la
        persona puede hacer el trabajo. Por ejemplo: «¿Puedes estar de pie durante un turno de 8
        horas?».
      </p>

      {lista.length === 0 ? (
        <p className="text-ink-muted">
          Esta vacante no tiene preguntas de descarte. Son opcionales.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {lista.map((p, i) => {
            const corta = p.texto.trim().length > 0 && p.texto.trim().length < 5;
            const palabra = palabraDescarteEn(p.texto);
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: el orden es la identidad de la pregunta
              <li key={i} className="flex flex-col gap-3 rounded-tarjeta border border-mist p-4">
                <Campo
                  etiqueta={`Pregunta ${i + 1}`}
                  value={p.texto}
                  maxLength={200}
                  onChange={(e) => cambiar(i, { texto: e.currentTarget.value })}
                  placeholder="Ej. ¿Tienes licencia de manejo tipo B vigente?"
                  error={corta ? "Escribe al menos 5 caracteres" : undefined}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <fieldset className="flex items-center gap-2">
                    <legend className="mr-1 text-sm text-ink-soft">Respuesta que buscas:</legend>
                    {[
                      { v: true, t: "Sí" },
                      { v: false, t: "No" },
                    ].map(({ v, t }) => (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={p.respuestaEsperada === v}
                        onClick={() => cambiar(i, { respuestaEsperada: v })}
                        className={unir(
                          "min-h-11 rounded-campo border px-5 font-medium",
                          p.respuestaEsperada === v
                            ? "border-navy bg-navy text-paper-2"
                            : "border-mist bg-paper-2 text-navy hover:border-sky-300",
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </fieldset>
                  <button
                    type="button"
                    onClick={() => quitar(i)}
                    className="min-h-11 text-sm font-medium text-ink-muted underline-offset-4 hover:text-orange-texto hover:underline"
                  >
                    Quitar
                  </button>
                </div>
                {palabra && (
                  <p className="flex flex-col gap-0.5 rounded-campo bg-orange-100 px-3 py-2 text-sm text-orange-texto">
                    <span className="font-semibold">Revisa esta pregunta</span>
                    <span className="text-navy">
                      Dice «{palabra}». Por ley no se puede pedir eso. Si la dejas así, un revisor
                      de InariMex la verá antes de publicarla. Mejor pregunta por lo que la persona
                      puede hacer.
                    </span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {lista.length < MAX && (
        <button
          type="button"
          onClick={agregar}
          className="min-h-12 self-start rounded-campo border border-dashed border-sky-300 px-4 font-medium text-sky-600 hover:border-navy hover:text-navy"
        >
          + Agregar pregunta{lista.length > 0 ? ` (${lista.length} de ${MAX})` : ""}
        </button>
      )}
    </section>
  );
}
