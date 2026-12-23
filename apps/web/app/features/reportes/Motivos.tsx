import { IconoAlerta, unir } from "@inarimex/ui";
import { useId } from "react";

type Motivo = { clave: string; nivel: "peligro" | "engano" | "otro"; texto: string };

const GRUPO = { peligro: "Me sentí en peligro", engano: "Me engañaron", otro: "Otra cosa" };
const NIVELES = ["peligro", "engano", "otro"] as const;

/** Elegir un solo motivo. Son frases largas: una por renglón, agrupadas por lo que pasó. */
export function Motivos({ motivos, error }: { motivos: Motivo[]; error?: string | undefined }) {
  const id = useId();
  // Con pocos motivos (los de la empresa) los grupos estorban.
  const conGrupos = motivos.length > 6;
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined} className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-ink-soft">¿Qué pasó?</legend>
      {error && (
        <p
          id={`${id}-error`}
          className="mensaje-campo mb-2 flex items-start gap-1.5 text-sm font-semibold text-orange-texto"
        >
          <IconoAlerta tamano={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
      <div className="flex flex-col gap-4">
        {NIVELES.map((nivel) => {
          const propios = motivos.filter((m) => m.nivel === nivel);
          if (propios.length === 0) return null;
          return (
            <div key={nivel} className="flex flex-col gap-2">
              {conGrupos && <p className="font-semibold text-navy">{GRUPO[nivel]}</p>}
              {propios.map((m) => (
                <label
                  key={m.clave}
                  className={unir(
                    "flex min-h-12 cursor-pointer items-center gap-3 rounded-campo border bg-paper-2 px-3 py-2.5 text-navy",
                    "hover:border-sky-300 has-checked:border-navy has-checked:bg-sky-100",
                    "has-focus-visible:outline-3 has-focus-visible:outline-sky-500",
                    error ? "border-orange-texto" : "border-mist",
                  )}
                >
                  <input
                    type="radio"
                    name="motivo"
                    value={m.clave}
                    className="size-5 shrink-0 accent-navy outline-none"
                  />
                  <span className="min-w-0 break-words">{m.texto}</span>
                </label>
              ))}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
