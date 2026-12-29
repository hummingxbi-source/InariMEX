import type { Contrato, Sector, Turno } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/**
 * Vacantes para el candidato, con su token (RF-30, RF-31, D-181). Filtrar, ordenar y contar lo hace la
 * base sobre todas las publicadas; aquí llega una página. Las funciones sacan a la persona de la
 * sesión y no devuelven nada a quien no es candidato.
 */
export type VacanteDeLista = {
  id: string;
  titulo: string;
  empresaNombre: string;
  empresaTieneLogo: boolean;
  municipio: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  turno: Turno | null;
  /** null: es de otro sector y no se compara. */
  porcentaje: number | null;
  publicadaEn: string;
};

/** Dónde se quedó la página anterior: los datos de su último renglón. */
export type Cursor = { porcentaje: number | null; publicadaEn: string; id: string };

export type ConsultaDeVacantes = {
  texto?: string | null;
  sector?: Sector | null;
  municipio?: string | null;
  turno?: Turno | null;
  contrato?: Contrato | null;
  sueldo?: number | null;
  semana?: boolean;
  /** Solo las que coinciden desde este porcentaje. */
  desde?: number | null;
  /** Solo las que coinciden menos. Las de otro sector siempre cuentan aquí. */
  menosDe?: number | null;
  sinPostular?: boolean;
  ids?: string[];
  despues?: Cursor | null;
  limite?: number;
};

export type ResumenDeVacantes = {
  publicadas: number;
  deTuSector: number;
  paraTi: number;
  muyBien: number;
  municipios: string[];
  municipiosDeTuSector: string[];
  turnosDeTuSector: Turno[];
};

export type RepositorioVacantesDelCandidato = {
  /** `total` cuenta todas las que cumplen, no solo las de la página. */
  buscar(consulta: ConsultaDeVacantes): Promise<{ vacantes: VacanteDeLista[]; total: number }>;
  resumen(minimo: number, muyBien: number): Promise<ResumenDeVacantes>;
};

type Fila = {
  id: string;
  titulo: string;
  empresa_nombre: string;
  tiene_logo: boolean;
  municipio: string | null;
  sueldo_min: number | null;
  sueldo_max: number | null;
  turno: Turno | null;
  coincidencia: number | null;
  publicada_en: string;
  total: number;
};

type FilaResumen = {
  publicadas: number;
  de_tu_sector: number;
  para_ti: number;
  muy_bien: number;
  municipios: string[];
  municipios_de_tu_sector: string[];
  turnos_de_tu_sector: Turno[];
};

function fallo(operacion: string, error: { code?: string }): never {
  console.error("candidato_vacantes_fallo", { operacion, codigo: error.code });
  throw new Error("Falló leer las vacantes");
}

export function crearRepositorioVacantesDelCandidato(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioVacantesDelCandidato {
  return {
    async buscar(c) {
      const { data, error } = await cliente.rpc("buscar_vacantes", {
        p_texto: c.texto ?? null,
        p_sector: c.sector ?? null,
        p_municipio: c.municipio ?? null,
        p_turno: c.turno ?? null,
        p_contrato: c.contrato ?? null,
        p_sueldo: c.sueldo ?? null,
        p_semana: c.semana ?? false,
        p_desde: c.desde ?? null,
        p_menos_de: c.menosDe ?? null,
        p_sin_postular: c.sinPostular ?? false,
        p_ids: c.ids ?? null,
        p_despues_coincidencia: c.despues ? (c.despues.porcentaje ?? -1) : null,
        p_despues_fecha: c.despues?.publicadaEn ?? null,
        p_despues_id: c.despues?.id ?? null,
        p_limite: c.limite ?? 20,
      });
      if (error) fallo("buscar", error);
      const filas = (data ?? []) as Fila[];
      return {
        total: filas[0]?.total ?? 0,
        vacantes: filas.map((f) => ({
          id: f.id,
          titulo: f.titulo,
          empresaNombre: f.empresa_nombre,
          empresaTieneLogo: f.tiene_logo,
          municipio: f.municipio,
          sueldoMin: f.sueldo_min,
          sueldoMax: f.sueldo_max,
          turno: f.turno,
          porcentaje: f.coincidencia,
          publicadaEn: f.publicada_en,
        })),
      };
    },

    async resumen(minimo, muyBien) {
      const { data, error } = await cliente.rpc("resumen_de_vacantes", {
        p_minimo: minimo,
        p_muy_bien: muyBien,
      });
      if (error) fallo("resumen", error);
      const r = data as FilaResumen;
      return {
        publicadas: r.publicadas,
        deTuSector: r.de_tu_sector,
        paraTi: r.para_ti,
        muyBien: r.muy_bien,
        municipios: r.municipios,
        municipiosDeTuSector: r.municipios_de_tu_sector,
        turnosDeTuSector: r.turnos_de_tu_sector,
      };
    },
  };
}
