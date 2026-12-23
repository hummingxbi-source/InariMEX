import { Tarjeta } from "@inarimex/ui";
import {
  NOMBRE_CONTRATO,
  NOMBRE_GRADO,
  NOMBRE_PRESTACION,
  NOMBRE_SECTOR,
  NOMBRE_TURNO,
  rangoDeSueldo,
} from "../vacantes/textos";

type Vacante = {
  tipo: "vacante";
  sector: keyof typeof NOMBRE_SECTOR;
  area: string | null;
  plazas: number;
  descripcion: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  jornada: string;
  horasSemana: number | null;
  turno: keyof typeof NOMBRE_TURNO | null;
  horario: string | null;
  contrato: keyof typeof NOMBRE_CONTRATO | null;
  prestaciones: string[];
  municipio: string | null;
  direccion: string | null;
  escolaridad: string | null;
  habilidades: string[];
  accesibilidad: string[];
  preguntaVideo: string | null;
  preguntas: string[];
};
type Cambio = {
  tipo: "cambio";
  antes: Record<string, unknown>;
  ahora: Record<string, unknown>;
};

const NOMBRE_JORNADA: Record<string, string> = {
  tiempo_completo: "Tiempo completo",
  medio_tiempo: "Medio tiempo",
  por_horas: "Por horas",
};

const NOMBRE_CAMPO: Record<string, string> = {
  titulo: "Puesto",
  descripcion: "Descripción",
  sueldo_min: "Sueldo desde",
  sueldo_max: "Sueldo hasta",
  direccion: "Dirección",
  domicilio: "Domicilio",
  municipio: "Municipio",
  cp: "Código postal",
  latitud: "Latitud",
  longitud: "Longitud",
  campos_sector: "Datos del sector",
};

/** El orden de lectura: lo que no esté aquí va al final. */
const ORDEN = Object.keys(NOMBRE_CAMPO);
const lugar = (campo: string) => (ORDEN.indexOf(campo) + ORDEN.length + 1) % (ORDEN.length + 1);

const nombreEn = (nombres: Record<string, string>, clave: string) => nombres[clave] ?? clave;

export function valorDeCampo(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "Vacío";
  if (typeof valor === "number" && campo.startsWith("sueldo_")) {
    return `$${valor.toLocaleString("en-US")} al mes`;
  }
  if (typeof valor === "object") {
    const partes = Object.entries(valor).map(([k, v]) => {
      const texto = v && typeof v === "object" ? Object.values(v).join(", ") : String(v);
      return `${k.replaceAll("_", " ")}: ${texto}`;
    });
    return partes.join("\n") || "Vacío";
  }
  return String(valor);
}

/** Lo que hay que leer antes de aprobar: la vacante completa, o qué cambia. */
export function ContenidoRevision({ revision }: { revision: Vacante | Cambio }) {
  if (revision.tipo === "cambio") {
    const { antes, ahora } = revision;
    // La sucursal manda su domicilio completo: solo se muestra lo que sí cambia.
    const campos = Object.keys(ahora)
      .filter((c) => valorDeCampo(c, antes[c]) !== valorDeCampo(c, ahora[c]))
      .sort((a, b) => lugar(a) - lugar(b));
    return (
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Qué cambia</h2>
        {campos.length === 0 && (
          <p className="text-ink-soft">Nada: ya quedó igual a lo que se ve.</p>
        )}
        {campos.map((campo) => (
          <Tarjeta key={campo}>
            <h3 className="font-semibold text-navy">{NOMBRE_CAMPO[campo] ?? campo}</h3>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2">
              {[
                ["Ahora se ve así", antes[campo]],
                ["Quiere cambiarlo a", ahora[campo]],
              ].map(([nombre, valor]) => (
                <div key={String(nombre)} className="min-w-0">
                  <dt className="text-sm text-ink-muted">{String(nombre)}</dt>
                  <dd className="break-words whitespace-pre-line text-navy">
                    {valorDeCampo(campo, valor)}
                  </dd>
                </div>
              ))}
            </dl>
          </Tarjeta>
        ))}
      </section>
    );
  }

  const v = revision;
  const filas: [string, string | null][] = [
    ["Plazas", String(v.plazas)],
    ["Sueldo", rangoDeSueldo(v.sueldoMin, v.sueldoMax)],
    ["Sector", [NOMBRE_SECTOR[v.sector], v.area].filter(Boolean).join(", ")],
    ["Contrato", v.contrato && NOMBRE_CONTRATO[v.contrato]],
    [
      "Jornada",
      [nombreEn(NOMBRE_JORNADA, v.jornada), v.horasSemana && `${v.horasSemana} horas a la semana`]
        .filter(Boolean)
        .join(", "),
    ],
    ["Horario", [v.turno && NOMBRE_TURNO[v.turno], v.horario].filter(Boolean).join(", ")],
    ["Prestaciones", v.prestaciones.map((p) => nombreEn(NOMBRE_PRESTACION, p)).join(", ")],
    ["Dónde", [v.direccion, v.municipio].filter(Boolean).join(", ")],
    ["Escolaridad mínima", v.escolaridad && nombreEn(NOMBRE_GRADO, v.escolaridad)],
    ["Habilidades", v.habilidades.join(", ")],
    ["Accesibilidad", v.accesibilidad.map((a) => a.replaceAll("_", " ")).join(", ")],
  ];
  const textos: [string, string[]][] = [
    ["Descripción", v.descripcion ? [v.descripcion] : []],
    ["Preguntas de descarte", v.preguntas],
    ["Pregunta para el video", v.preguntaVideo ? [v.preguntaVideo] : []],
  ];
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Qué quiere publicar</h2>
      <p className="text-ink-soft">
        Revisa que el puesto y las plazas sean creíbles, y que no pida edad, sexo, estado civil,
        embarazo, apariencia, religión ni salud: la ley no lo permite.
      </p>
      <Tarjeta>
        <div className="flex flex-col gap-6">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {filas
              .filter(([, valor]) => valor)
              .map(([nombre, valor]) => (
                <div key={nombre} className="min-w-0">
                  <dt className="text-sm text-ink-muted">{nombre}</dt>
                  <dd className="font-medium break-words text-navy">{valor}</dd>
                </div>
              ))}
          </dl>
          {textos
            .filter(([, renglones]) => renglones.length > 0)
            .map(([nombre, renglones]) => (
              <div key={nombre}>
                <h3 className="text-sm text-ink-muted">{nombre}</h3>
                {renglones.map((r) => (
                  <p key={r} className="mt-1 break-words whitespace-pre-line text-navy">
                    {r}
                  </p>
                ))}
              </div>
            ))}
        </div>
      </Tarjeta>
    </section>
  );
}
