import type { Contrato, Grado, Prestacion, Sector, Turno } from "@inarimex/esquemas";
import { Tarjeta } from "@inarimex/ui";
import {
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
  return (
    <Tarjeta className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-sky-100 px-3 py-1 font-medium text-navy">
            {NOMBRE_SECTOR[v.sector]}
          </span>
          {v.plazas > 1 && <span className="text-ink-muted">{v.plazas} plazas</span>}
        </div>
        <h2 className="text-xl font-semibold text-navy">{v.titulo}</h2>
        <p className="text-ink-soft">
          {v.empresa}
          {lugar ? ` · ${lugar}` : ""}
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div className="col-span-2">
          <dt className="text-ink-muted">Sueldo</dt>
          <dd className="text-lg font-semibold text-navy tabular-nums">
            {rangoDeSueldo(v.sueldoMin, v.sueldoMax)}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">Turno</dt>
          <dd className="font-medium text-navy">
            {v.turno ? NOMBRE_TURNO[v.turno] : "Por definir"}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">Contrato</dt>
          <dd className="font-medium text-navy">
            {v.contrato ? NOMBRE_CONTRATO[v.contrato] : "Por definir"}
          </dd>
        </div>
        {v.horario && (
          <div className="col-span-2">
            <dt className="text-ink-muted">Horario</dt>
            <dd className="font-medium text-navy">{v.horario}</dd>
          </div>
        )}
      </dl>

      {v.prestaciones.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-navy">Prestaciones</h3>
          <ul className="flex flex-wrap gap-2">
            {v.prestaciones.map((p) => (
              <li
                key={p}
                className="rounded-full border border-mist px-3 py-1 text-sm text-ink-soft"
              >
                {NOMBRE_PRESTACION[p]}
              </li>
            ))}
          </ul>
        </section>
      )}

      {v.descripcion && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-navy">Qué harás</h3>
          <p className="whitespace-pre-line text-ink-soft">{v.descripcion}</p>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-navy">Lo que piden</h3>
        <ul className="flex flex-col gap-1 text-ink-soft">
          <li>Experiencia: {NOMBRE_EXPERIENCIA[v.experienciaMinMeses] ?? "Sin experiencia"}</li>
          <li>
            Escolaridad:{" "}
            {v.escolaridadMin ? `${NOMBRE_GRADO[v.escolaridadMin]} o más` : "Sin requisito"}
          </li>
          {v.habilidades.length > 0 && <li>Habilidades: {v.habilidades.join(", ")}</li>}
        </ul>
      </section>

      {v.pideVideo && v.preguntaVideo && (
        <section className="flex flex-col gap-1 rounded-campo bg-sky-100 px-4 py-3">
          <h3 className="text-sm font-semibold text-navy">Video de hasta 1 minuto</h3>
          <p className="text-ink-soft">{v.preguntaVideo}</p>
        </section>
      )}
    </Tarjeta>
  );
}
