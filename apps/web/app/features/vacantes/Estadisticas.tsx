import { Tarjeta } from "@inarimex/ui";

// Bloque de estadísticas de una vacante (EMPRESA-CIERRE 4.5). Solo conteos, nunca datos de una
// persona. El tiempo de respuesta llega ya como frase desde el loader (los componentes no importan
// de server/). Diseño sobrio y de datos, sin gradientes ni colores fuertes (RNF-04).

export type DatosEstadisticas = {
  vistas: number;
  postulaciones: number;
  cumplenDescarte: number;
  tienePreguntas: boolean;
  porEtapa: {
    enviada: number;
    vista: number;
    en_revision: number;
    entrevista: number;
    contratado: number;
    descartado: number;
  };
  tiempoRespuesta: string;
  contratados: number;
  plazas: number;
};

/** Las etapas del embudo en orden, con su nombre. "Retirada" no se muestra: la empresa no la ve. */
const EMBUDO: { clave: keyof DatosEstadisticas["porEtapa"]; nombre: string }[] = [
  { clave: "enviada", nombre: "Nuevas" },
  { clave: "vista", nombre: "Vistas" },
  { clave: "en_revision", nombre: "En revisión" },
  { clave: "entrevista", nombre: "En entrevista" },
  { clave: "contratado", nombre: "Contratadas" },
  { clave: "descartado", nombre: "Descartadas" },
];

function Dato({ numero, etiqueta }: { numero: string; etiqueta: string }) {
  return (
    <div className="rounded-tarjeta border border-mist bg-paper-2 p-4">
      <p className="text-2xl font-semibold text-navy">{numero}</p>
      <p className="text-sm text-ink-soft">{etiqueta}</p>
    </div>
  );
}

export function EstadisticasVacante({ stats }: { stats: DatosEstadisticas }) {
  const totalEmbudo = EMBUDO.reduce((suma, e) => suma + stats.porEtapa[e.clave], 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Dato numero={String(stats.vistas)} etiqueta="Personas que la vieron" />
        <Dato numero={String(stats.postulaciones)} etiqueta="Se postularon" />
        <Dato numero={`${stats.contratados} de ${stats.plazas}`} etiqueta="Plazas cubiertas" />
      </div>

      {stats.tienePreguntas && (
        <p className="text-sm text-ink-soft">
          <span className="font-semibold text-navy">{stats.cumplenDescarte}</span> de{" "}
          {stats.postulaciones} cumplen tus preguntas de descarte.
        </p>
      )}

      {totalEmbudo > 0 && (
        <Tarjeta>
          <h3 className="mb-3 text-sm font-semibold text-navy">En qué etapa van</h3>
          {/* Barras en SVG: la CSP ignora los style="" (D-098). El ancho va como atributo. */}
          <dl className="flex flex-col gap-2">
            {EMBUDO.map((e) => {
              const n = stats.porEtapa[e.clave];
              const ancho = Math.round((n / totalEmbudo) * 100);
              return (
                <div key={e.clave} className="grid grid-cols-[7rem_1fr_1.75rem] items-center gap-3">
                  <dt className="text-sm text-ink-soft">{e.nombre}</dt>
                  <dd>
                    <svg
                      aria-hidden="true"
                      className="block h-2 w-full overflow-hidden rounded-full bg-mist"
                    >
                      <rect width={`${ancho}%`} height="100%" rx="4" className="fill-sky-500" />
                    </svg>
                  </dd>
                  <span className="text-right text-sm font-semibold text-navy tabular-nums">
                    {n}
                  </span>
                </div>
              );
            })}
          </dl>
        </Tarjeta>
      )}

      <div className="rounded-tarjeta border border-mist bg-paper-2 p-4">
        <p className="text-sm text-ink-soft">Tiempo a la primera respuesta</p>
        <p className="font-semibold text-navy">{stats.tiempoRespuesta}</p>
      </div>
    </div>
  );
}
