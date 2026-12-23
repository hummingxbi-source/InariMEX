import {
  type CamposEscuelas,
  type CamposRestaurantes,
  type CamposSalud,
  CEDULA,
  DIAS_DESCANSO,
  DURACIONES_ESCUELA,
  ESQUEMAS_GUARDIA,
  NIVELES_ESCOLARES,
  type Sector,
} from "@inarimex/esquemas";
import { Campo, Casilla } from "@inarimex/ui";
import { useState } from "react";
import { Opciones } from "../formularios/Opciones";
import { Seccion } from "../formularios/Seccion";
import { IconoCredencial, IconoRegalo, IconoRequisitos } from "./iconos";
import {
  NOMBRE_CEDULA,
  NOMBRE_DIA_DESCANSO,
  NOMBRE_DURACION,
  NOMBRE_ESQUEMA_GUARDIA,
  NOMBRE_NIVEL,
} from "./textos";

type Errores = Record<string, string | undefined>;

/**
 * Campos propios del sector de la vacante (RF-111). El formulario cambia según el sector de la
 * vacante, no el de la empresa: un hospital que busca cocinero ve los de restaurantes. Se guardan
 * en `vacantes.campos_sector`. Los textos son los que piden las vacantes reales (docs/VACANTES-POR-SECTOR.md).
 */
export function CamposSector({
  sector,
  campos,
  errores,
}: {
  sector: Sector;
  campos: CamposSalud | CamposRestaurantes | CamposEscuelas | null;
  errores: Errores;
}) {
  if (sector === "salud") return <Salud campos={campos as CamposSalud | null} errores={errores} />;
  if (sector === "restaurantes")
    return <Restaurantes campos={campos as CamposRestaurantes | null} errores={errores} />;
  return <Escuelas campos={campos as CamposEscuelas | null} errores={errores} />;
}

function Salud({ campos, errores }: { campos: CamposSalud | null; errores: Errores }) {
  const [guardias, setGuardias] = useState(campos?.guardias ?? false);
  return (
    <Seccion Icono={IconoCredencial} titulo="Detalles de salud">
      <Casilla
        name="guardias"
        checked={guardias}
        onChange={(e) => setGuardias(e.currentTarget.checked)}
        etiqueta="El puesto incluye guardias"
      />
      {guardias && (
        <>
          <Opciones
            leyenda="Esquema de la guardia"
            nombre="esquemaGuardia"
            opciones={ESQUEMAS_GUARDIA.map((v) => ({ valor: v, texto: NOMBRE_ESQUEMA_GUARDIA[v] }))}
            marcadas={[campos?.esquemaGuardia ?? ""]}
            error={errores.esquemaGuardia}
          />
          <Campo
            name="horarioGuardia"
            etiqueta="Horario de la guardia (opcional)"
            placeholder="Ej. de 20:00 a 8:00"
            defaultValue={campos?.horarioGuardia ?? ""}
            error={errores.horarioGuardia}
          />
        </>
      )}
      <Opciones
        leyenda="Cédula profesional"
        nombre="cedula"
        opciones={CEDULA.map((v) => ({ valor: v, texto: NOMBRE_CEDULA[v] }))}
        marcadas={[campos?.cedula ?? "no_requerida"]}
        error={errores.cedula}
      />
    </Seccion>
  );
}

function Restaurantes({
  campos,
  errores,
}: {
  campos: CamposRestaurantes | null;
  errores: Errores;
}) {
  const [propinas, setPropinas] = useState(campos?.propinas ?? false);
  return (
    <Seccion Icono={IconoRegalo} titulo="Detalles de restaurantes">
      <Casilla
        name="propinas"
        checked={propinas}
        onChange={(e) => setPropinas(e.currentTarget.checked)}
        etiqueta="El puesto recibe propinas"
      />
      {propinas && (
        <Campo
          name="propinasAprox"
          inputMode="numeric"
          etiqueta="Propinas aproximadas al mes (opcional)"
          ayuda="Siempre se muestra como aproximado."
          placeholder="Ej. 2,000"
          defaultValue={campos?.propinasAprox?.toString() ?? ""}
          error={errores.propinasAprox}
        />
      )}
      <Casilla
        name="turnoPartido"
        defaultChecked={campos?.turnoPartido ?? false}
        etiqueta="Turno partido (comida y cena con descanso en medio)"
      />
      <Opciones
        leyenda="Día de descanso"
        nombre="diaDescanso"
        opciones={DIAS_DESCANSO.map((v) => ({ valor: v, texto: NOMBRE_DIA_DESCANSO[v] }))}
        marcadas={[campos?.diaDescanso ?? "rotativo"]}
        error={errores.diaDescanso}
      />
      <Casilla
        name="transporteCierre"
        defaultChecked={campos?.transporteCierre ?? false}
        etiqueta="Hay apoyo de transporte al cierre"
      />
    </Seccion>
  );
}

function Escuelas({ campos, errores }: { campos: CamposEscuelas | null; errores: Errores }) {
  return (
    <Seccion Icono={IconoRequisitos} titulo="Detalles de escuelas">
      <Opciones
        leyenda="Nivel"
        nombre="nivel"
        opciones={NIVELES_ESCOLARES.map((v) => ({ valor: v, texto: NOMBRE_NIVEL[v] }))}
        marcadas={[campos?.nivel ?? ""]}
        error={errores.nivel}
      />
      <Campo
        name="materia"
        etiqueta="Materia (opcional)"
        placeholder="Ej. Matemáticas"
        defaultValue={campos?.materia ?? ""}
        error={errores.materia}
      />
      <Opciones
        leyenda="Duración"
        nombre="duracion"
        opciones={DURACIONES_ESCUELA.map((v) => ({ valor: v, texto: NOMBRE_DURACION[v] }))}
        marcadas={[campos?.duracion ?? "indefinido"]}
        error={errores.duracion}
      />
      <Campo
        name="inicio"
        etiqueta="¿Cuándo empieza? (opcional)"
        placeholder="Ej. Ciclo escolar 2027-2028"
        defaultValue={campos?.inicio ?? ""}
        error={errores.inicio}
      />
    </Seccion>
  );
}
