import {
  AREAS_RESTAURANTES,
  AREAS_SALUD,
  type CamposSectorCv as Campos,
  type CvEscuelas,
  type CvRestaurantes,
  type CvSalud,
  ESQUEMAS_GUARDIA,
  NIVELES_ESCOLARES,
  type Sector,
} from "@inarimex/esquemas";
import { Campo, Casilla } from "@inarimex/ui";
import { type ReactNode, useId } from "react";
import { NOMBRE_ESQUEMA_GUARDIA, NOMBRE_NIVEL } from "../vacantes/textos";
import { Chips } from "./Seleccion";
import { NOMBRE_AREA_RESTAURANTES, NOMBRE_AREA_SALUD } from "./textos";

type Errores = Record<string, string | undefined>;

/**
 * Lo propio del sector en el paso "Lo que buscas" (D-134). Mismos nombres de campo que la vacante,
 * para poder compararlos. Todo es opcional.
 */
export function CamposSectorCv({
  sector,
  campos,
  tieneCedula,
  errores,
}: {
  sector: Sector;
  campos: Campos | null;
  tieneCedula: boolean;
  errores: Errores;
}) {
  if (sector === "salud")
    return <Salud campos={campos as CvSalud | null} tieneCedula={tieneCedula} errores={errores} />;
  if (sector === "restaurantes")
    return <Restaurantes campos={campos as CvRestaurantes | null} errores={errores} />;
  return <Escuelas campos={campos as CvEscuelas | null} errores={errores} />;
}

function Detalles({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-lg font-semibold text-navy">
          {titulo} <span className="font-normal text-ink-muted">(opcional)</span>
        </h2>
        <p className="text-sm text-ink-muted">
          Llena solo lo que te sirva. Es lo mismo que las empresas ponen en sus vacantes.
        </p>
      </div>
      {children}
    </section>
  );
}

function Salud({
  campos,
  tieneCedula,
  errores,
}: {
  campos: CvSalud | null;
  tieneCedula: boolean;
  errores: Errores;
}) {
  return (
    <Detalles titulo="Tu trabajo en salud">
      <Chips
        leyenda="Guardias que puedes cubrir"
        nombre="esquemaGuardia"
        tipo="checkbox"
        opciones={ESQUEMAS_GUARDIA.map((g) => ({ valor: g, texto: NOMBRE_ESQUEMA_GUARDIA[g] }))}
        marcadas={campos?.esquemaGuardia ?? []}
        error={errores.esquemaGuardia}
      />
      <Chips
        leyenda="Áreas en las que trabajas"
        nombre="area"
        tipo="checkbox"
        opciones={AREAS_SALUD.map((a) => ({ valor: a, texto: NOMBRE_AREA_SALUD[a] }))}
        marcadas={campos?.area ?? []}
        error={errores.area}
      />
      <p className="text-sm text-ink-muted">
        {tieneCedula
          ? "Ya tengo tu cédula profesional: la pusiste en Formación."
          : "Si tienes cédula profesional, ponla en el paso Formación, junto a tus estudios."}
      </p>
    </Detalles>
  );
}

function Restaurantes({ campos, errores }: { campos: CvRestaurantes | null; errores: Errores }) {
  return (
    <Detalles titulo="Tu trabajo en restaurantes">
      <fieldset className="flex flex-col">
        <legend className="mb-1 text-sm font-medium text-ink-soft">
          Horarios que puedes cubrir
        </legend>
        <Casilla name="apertura" defaultChecked={campos?.apertura ?? false} etiqueta="Apertura" />
        <Casilla name="cierre" defaultChecked={campos?.cierre ?? false} etiqueta="Cierre" />
        <Casilla
          name="turnoPartido"
          defaultChecked={campos?.turnoPartido ?? false}
          etiqueta="Turno partido (comida y cena con descanso en medio)"
        />
      </fieldset>
      <Chips
        leyenda="Áreas en las que trabajas"
        nombre="area"
        tipo="checkbox"
        opciones={AREAS_RESTAURANTES.map((a) => ({ valor: a, texto: NOMBRE_AREA_RESTAURANTES[a] }))}
        marcadas={campos?.area ?? []}
        error={errores.area}
      />
    </Detalles>
  );
}

function Escuelas({ campos, errores }: { campos: CvEscuelas | null; errores: Errores }) {
  return (
    <Detalles titulo="Tu trabajo en escuelas">
      <Chips
        leyenda="Niveles en los que das clase"
        nombre="nivel"
        tipo="checkbox"
        opciones={NIVELES_ESCOLARES.map((n) => ({ valor: n, texto: NOMBRE_NIVEL[n] }))}
        marcadas={campos?.nivel ?? []}
        error={errores.nivel}
      />
      <Campo
        etiqueta="Materias que das"
        name="materia"
        placeholder="Ej. Matemáticas, Español"
        ayuda="Sepáralas con comas. Hasta 10."
        defaultValue={campos?.materia.join(", ") ?? ""}
        error={errores.materia}
      />
      <Campo
        etiqueta="Horas libres a la semana"
        name="horasLibres"
        inputMode="numeric"
        maxLength={2}
        placeholder="Ej. 20"
        defaultValue={campos?.horasLibres?.toString() ?? ""}
        error={errores.horasLibres}
      />
    </Detalles>
  );
}
