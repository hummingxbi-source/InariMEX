import { clasesBoton } from "@inarimex/ui";
import { Link } from "react-router";
import { MarcoPublico } from "../../features/publico/MarcoPublico";
import { PARA_CANDIDATOS, PARA_EMPRESAS, type Pregunta } from "../../features/publico/preguntas";
import type { Route } from "./+types/ayuda";

// RF-94 · Preguntas frecuentes, sin cuenta. Todas abiertas: se leen de corrido y se encuentran con el
// buscador del navegador. Cada una tiene su dirección (/ayuda#retirar) para poder mandarla.

export function meta(_: Route.MetaArgs) {
  return [
    { title: "Preguntas frecuentes · InariMex" },
    {
      name: "description",
      content:
        "Cómo buscar trabajo o contratar en InariMex: qué cuesta, quién ve tus datos y qué necesitas para empezar.",
    },
  ];
}

export default function Ayuda() {
  return (
    <MarcoPublico>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl leading-tight font-semibold text-navy sm:text-4xl">
          Preguntas frecuentes
        </h1>
        <p className="text-lg text-ink-soft">
          Lo que conviene saber antes de buscar trabajo o contratar aquí.
        </p>
      </div>
      <Seccion id="candidatos" titulo="Si buscas trabajo" preguntas={PARA_CANDIDATOS} />
      <Link to="/empleos" className={`${clasesBoton("principal")} self-start max-sm:w-full`}>
        Ver empleos
      </Link>
      <Seccion id="empresas" titulo="Si buscas personal" preguntas={PARA_EMPRESAS} />
      <Link
        to="/registro?rol=empresa"
        className={`${clasesBoton("secundario")} self-start max-sm:w-full`}
      >
        Registrar mi empresa
      </Link>
    </MarcoPublico>
  );
}

function Seccion({ id, titulo, preguntas }: { id: string; titulo: string; preguntas: Pregunta[] }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6 border-t border-mist pt-6">
      <h2 id={id} className="scroll-mt-4 text-2xl font-semibold text-navy">
        {titulo}
      </h2>
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-2">
        {preguntas.map((p) => (
          <div key={p.id} id={p.id} className="flex scroll-mt-4 flex-col gap-1">
            <h3 className="text-lg font-semibold text-navy">{p.pregunta}</h3>
            <p className="text-ink-soft">{p.respuesta}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
