import {
  GRADOS,
  type Grado,
  type PesosCoincidencia,
  type Sector,
  type Turno,
} from "@inarimex/esquemas";
import type { Cv } from "../tipos";

/**
 * RF-34 · Coincidencia entre el CV y una vacante, de 0 a 100, con los pesos que configura el admin
 * (D-108). El sector es obligatorio: si no coincide, la vacante no sale en "Para ti".
 *
 * Es la misma cuenta que `privado.calcular_coincidencia` hace al postularse: si cambia una, cambia
 * la otra. PENDIENTE (D-024): como aún no hay catálogo de municipios con coordenadas (C), la
 * distancia se aproxima: mismo municipio = cerca; otro municipio = a medias.
 */

/** Lo que A necesita de una vacante publicada (B la entrega como VacanteParaCandidato). */
export type VacanteComparable = {
  sector: Sector;
  municipio: string | null;
  turno: Turno | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  habilidades: string[];
  experienciaMinMeses: number;
  escolaridadMin: Grado | null;
};

export type ClaveRazon = keyof PesosCoincidencia;
export type Razon = { clave: ClaveRazon; cumple: "si" | "parcial" | "no"; texto: string };
export type Coincidencia = { porcentaje: number; razones: Razon[] };

const NOMBRE_TURNO: Record<Turno, string> = {
  matutino: "matutino",
  vespertino: "vespertino",
  nocturno: "nocturno",
  mixto: "mixto",
  fines_de_semana: "fines de semana",
};

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const enPesos = (n: number) => `$${n.toLocaleString("es-MX")}`;

function mesesEntre(inicio: string, fin: string | null, hoy: Date): number {
  const [ai, mi] = inicio.split("-").map(Number);
  const [af, mf] = fin ? fin.split("-").map(Number) : [hoy.getFullYear(), hoy.getMonth() + 1];
  if (!ai || !mi || !af || !mf) return 0;
  return Math.max(0, (af - ai) * 12 + (mf - mi));
}

function cumpleDe(puntos: number): Razon["cumple"] {
  if (puntos >= 1) return "si";
  return puntos > 0 ? "parcial" : "no";
}

/** null si el sector no coincide (no se muestra en "Para ti"). */
export function calcularCoincidencia(
  cv: Cv,
  vacante: VacanteComparable,
  pesos: PesosCoincidencia,
  hoy = new Date(),
): Coincidencia | null {
  if (!cv.sector || cv.sector !== vacante.sector) return null;
  const razones: Array<Razon & { puntos: number }> = [];

  // Zona (aproximada, ver PENDIENTE arriba).
  const mismaZona = Boolean(
    cv.municipio && vacante.municipio && normalizar(cv.municipio) === normalizar(vacante.municipio),
  );
  razones.push({
    clave: "zona",
    puntos: mismaZona ? 1 : 0.5,
    cumple: mismaZona ? "si" : "parcial",
    texto: mismaZona
      ? `Es en ${vacante.municipio}, donde vives`
      : vacante.municipio
        ? `Es en ${vacante.municipio}`
        : "La zona se acuerda con la empresa",
  });

  // Turno: igual = 100; si alguno es "mixto" = 50.
  const turno = vacante.turno;
  const tTurno =
    turno === null || cv.turnos.includes(turno)
      ? 1
      : turno === "mixto" || cv.turnos.includes("mixto")
        ? 0.5
        : 0;
  razones.push({
    clave: "turno",
    puntos: tTurno,
    cumple: cumpleDe(tTurno),
    texto:
      turno === null
        ? "El turno se acuerda con la empresa"
        : tTurno === 1
          ? `Turno ${NOMBRE_TURNO[turno]}, como buscas`
          : `Es turno ${NOMBRE_TURNO[turno]}`,
  });

  // Sueldo: contra el mínimo del rango, que es lo que la vacante asegura (D-057, D-133). Si esperas
  // más, baja según la diferencia: con 50 % arriba ya no cuenta.
  let tSueldo = 1;
  let textoSueldo = "El sueldo te queda";
  if (vacante.sueldoMin === null) {
    textoSueldo = "El sueldo se acuerda con la empresa";
  } else if (cv.sueldoMin !== null && cv.sueldoMin > vacante.sueldoMin) {
    tSueldo = Math.max(0, 1 - (cv.sueldoMin - vacante.sueldoMin) / vacante.sueldoMin / 0.5);
    const llega = vacante.sueldoMax !== null && vacante.sueldoMax >= cv.sueldoMin;
    textoSueldo = llega
      ? `Paga de ${enPesos(vacante.sueldoMin)} a ${enPesos(vacante.sueldoMax ?? 0)} y tú buscas desde ${enPesos(cv.sueldoMin)}`
      : `Paga hasta ${enPesos(vacante.sueldoMax ?? vacante.sueldoMin)} y tú buscas desde ${enPesos(cv.sueldoMin)}`;
  } else if (cv.sueldoMin !== null) {
    textoSueldo = `Paga desde ${enPesos(vacante.sueldoMin)}, dentro de lo que buscas`;
  }
  razones.push({ clave: "sueldo", puntos: tSueldo, cumple: cumpleDe(tSueldo), texto: textoSueldo });

  // Habilidades y certificaciones: proporción de las que piden que tienes.
  const tuyas = [...cv.habilidades, ...cv.certificaciones.map((c) => c.nombre)].map(normalizar);
  const piden = vacante.habilidades.map((h) => ({ h, n: normalizar(h) }));
  const tienes = piden.filter(({ n }) => tuyas.some((t) => t.includes(n) || n.includes(t)));
  const tHab = piden.length === 0 ? 1 : tienes.length / piden.length;
  razones.push({
    clave: "habilidades",
    puntos: tHab,
    cumple: cumpleDe(tHab),
    texto:
      piden.length === 0
        ? "No piden habilidades específicas"
        : `Tienes ${tienes.length} de ${piden.length} habilidades que piden`,
  });

  // Experiencia: meses trabajados contra el mínimo que piden.
  const meses = cv.experiencias.reduce((s, e) => s + mesesEntre(e.inicio, e.fin, hoy), 0);
  const min = vacante.experienciaMinMeses;
  const tExp = min === 0 ? 1 : Math.min(1, meses / min);
  const anios = (m: number) =>
    m >= 12 ? `${Math.round(m / 12)} año${m >= 18 ? "s" : ""}` : `${m} meses`;
  razones.push({
    clave: "experiencia",
    puntos: tExp,
    cumple: cumpleDe(tExp),
    texto:
      min === 0
        ? "No piden experiencia"
        : tExp === 1
          ? `Piden ${anios(min)} de experiencia y tú la tienes`
          : `Piden ${anios(min)} de experiencia`,
  });

  // Escolaridad: cumple o no.
  const tuGrado = Math.max(-1, ...cv.formaciones.map((f) => GRADOS.indexOf(f.grado)));
  const pideGrado = vacante.escolaridadMin ? GRADOS.indexOf(vacante.escolaridadMin) : -1;
  const tEsc = tuGrado >= pideGrado ? 1 : 0;
  razones.push({
    clave: "escolaridad",
    puntos: tEsc,
    cumple: cumpleDe(tEsc),
    texto:
      pideGrado < 0
        ? "No piden escolaridad mínima"
        : tEsc === 1
          ? "Cumples la escolaridad que piden"
          : "Piden más escolaridad de la que registraste",
  });

  const porcentaje = Math.round(razones.reduce((s, r) => s + r.puntos * pesos[r.clave], 0));
  return { porcentaje, razones: razones.map(({ puntos: _p, ...r }) => r) };
}

/** "Vacantes para ti": solo las de tu sector, de la que más te queda a la que menos. */
export function ordenarParaTi<V extends VacanteComparable>(
  cv: Cv,
  vacantes: V[],
  pesos: PesosCoincidencia,
  hoy = new Date(),
): Array<V & { coincidencia: Coincidencia }> {
  return vacantes
    .flatMap((v) => {
      const coincidencia = calcularCoincidencia(cv, v, pesos, hoy);
      return coincidencia ? [{ ...v, coincidencia }] : [];
    })
    .sort((a, b) => b.coincidencia.porcentaje - a.coincidencia.porcentaje);
}

/** Luis, 15 dic: de 40 % para arriba; lo demás va detrás de "Otras" (D-131). */
export const MINIMO_PARA_TI = 40;

export function separarPorMinimo<V extends { coincidencia: Coincidencia | null }>(vacantes: V[]) {
  const paraTi: V[] = [];
  const otras: V[] = [];
  for (const v of vacantes)
    (v.coincidencia && v.coincidencia.porcentaje >= MINIMO_PARA_TI ? paraTi : otras).push(v);
  return { paraTi, otras };
}
