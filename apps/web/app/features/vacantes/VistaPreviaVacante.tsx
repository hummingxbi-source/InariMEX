import type {
  CamposSector,
  Contrato,
  Grado,
  Jornada,
  Prestacion,
  Sector,
  Turno,
} from "@inarimex/esquemas";
import {
  IconoCalendario,
  IconoDocumento,
  IconoMaletin,
  IconoReloj,
  IconoUbicacion,
  IconoVideo,
} from "./iconos";
import { inicialesEmpresa } from "./Marca";
import {
  detallesSector,
  jornadaConHoras,
  NOMBRE_CONTRATO,
  NOMBRE_EXPERIENCIA,
  NOMBRE_GRADO,
  NOMBRE_PRESTACION,
  NOMBRE_SECTOR,
  NOMBRE_TURNO,
  rangoDeSueldo,
} from "./textos";

export type DatosVistaPrevia = {
  empresa: string;
  titulo: string;
  sector: Sector;
  area: string | null;
  plazas: number;
  descripcion: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  jornada: Jornada;
  horasSemana: number | null;
  camposSector: CamposSector | null;
  turno: Turno | null;
  horario: string | null;
  contrato: Contrato | null;
  prestaciones: Prestacion[];
  municipio: string | null;
  direccion: string | null;
  mostrarDireccion: boolean;
  escolaridadMin: Grado | null;
  experienciaMinMeses: number;
  habilidades: string[];
  pideVideo: boolean;
  preguntaVideo: string | null;
};

/**
 * Así verá el candidato la vacante (RF-20: "vista previa de cómo la verá el candidato").
 * Sin zorro: es información para decidir (docs/IDENTIDAD.md, regla 3).
 */
export function VistaPreviaVacante({ v }: { v: DatosVistaPrevia }) {
  const lugar = [v.mostrarDireccion ? v.direccion : null, v.municipio].filter(Boolean).join(", ");
  const datos = [
    { Icono: IconoMaletin, nombre: "Jornada", valor: jornadaConHoras(v.jornada, v.horasSemana) },
    { Icono: IconoReloj, nombre: "Turno", valor: v.turno && NOMBRE_TURNO[v.turno] },
    { Icono: IconoDocumento, nombre: "Contrato", valor: v.contrato && NOMBRE_CONTRATO[v.contrato] },
    ...(v.horario ? [{ Icono: IconoCalendario, nombre: "Horario", valor: v.horario }] : []),
    { Icono: IconoUbicacion, nombre: "Dónde", valor: lugar },
  ];
  return (
    <article className="overflow-hidden rounded-tarjeta border border-navy bg-paper-2">
      <header className="flex flex-col gap-4 bg-navy px-4 py-5 text-paper-2 sm:px-6">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-tarjeta bg-paper-2 font-semibold text-navy"
          >
            {inicialesEmpresa(v.empresa)}
          </span>
          <div className="flex min-w-0 flex-col">
            <p className="font-medium break-words">{v.empresa}</p>
            <p className="text-sm text-sky-200">
              {NOMBRE_SECTOR[v.sector]}
              {v.plazas > 1 && `, ${v.plazas} plazas`}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl leading-tight font-semibold text-balance break-words">
            {v.titulo}
          </h2>
          <p className="text-lg font-semibold text-orange-300 tabular-nums">
            <span className="sr-only">Sueldo: </span>
            {rangoDeSueldo(v.sueldoMin, v.sueldoMax)}
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-6 px-4 py-5 sm:px-6">
        <dl className="grid gap-4 sm:grid-cols-2">
          {datos.map(({ Icono, nombre, valor }) => (
            <div key={nombre} className="flex gap-3">
              <Icono tamano={22} className="mt-0.5 shrink-0 text-sky-600" />
              <div className="flex min-w-0 flex-col">
                <dt className="text-sm text-ink-muted">{nombre}</dt>
                <dd className="font-medium break-words text-navy">{valor || "Por definir"}</dd>
              </div>
            </div>
          ))}
        </dl>

        {detallesSector(v.sector, v.camposSector).length > 0 && (
          <dl className="grid gap-4 sm:grid-cols-2">
            {detallesSector(v.sector, v.camposSector).map(({ etiqueta, valor }) => (
              <div key={etiqueta} className="flex min-w-0 flex-col">
                <dt className="text-sm text-ink-muted">{etiqueta}</dt>
                <dd className="font-medium break-words text-navy">{valor}</dd>
              </div>
            ))}
          </dl>
        )}

        {v.descripcion && (
          <section className="flex flex-col gap-1.5">
            <h3 className="font-semibold text-navy">Qué harás</h3>
            <p className="whitespace-pre-line break-words text-ink-soft">{v.descripcion}</p>
          </section>
        )}

        <section className="flex flex-col gap-1.5">
          <h3 className="font-semibold text-navy">Lo que piden</h3>
          <ul className="flex flex-col gap-1 text-ink-soft">
            <li>Experiencia: {NOMBRE_EXPERIENCIA[v.experienciaMinMeses] ?? "Sin experiencia"}</li>
            <li>
              Escolaridad:{" "}
              {v.escolaridadMin ? `${NOMBRE_GRADO[v.escolaridadMin]} o más` : "Sin requisito"}
            </li>
            {v.habilidades.length > 0 && <li>Habilidades: {v.habilidades.join(", ")}</li>}
          </ul>
        </section>

        {v.prestaciones.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="font-semibold text-navy">Prestaciones</h3>
            <ul className="flex flex-wrap gap-2">
              {v.prestaciones.map((p) => (
                <li key={p} className="rounded-full bg-sky-100 px-3 py-1 text-sm text-navy">
                  {NOMBRE_PRESTACION[p]}
                </li>
              ))}
            </ul>
          </section>
        )}

        {v.pideVideo && v.preguntaVideo && (
          <section className="flex gap-3 rounded-campo bg-sky-100 px-4 py-3">
            <IconoVideo tamano={22} className="mt-0.5 shrink-0 text-sky-600" />
            <div className="flex flex-col">
              <h3 className="font-semibold text-navy">Video de hasta 1 minuto</h3>
              <p className="text-ink-soft">{v.preguntaVideo}</p>
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
