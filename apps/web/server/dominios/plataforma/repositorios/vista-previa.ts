import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/**
 * Vista previa pública de vacantes (antes de crear cuenta). Usa la llave de servicio porque
 * quien la ve todavía no tiene sesión. Qué vacantes salen y con qué datos lo decide la base
 * (D-111): las mismas que vería un candidato, sin ids ni dirección. El conteo no tiene tope (D-149).
 */
export type VacantePublica = {
  titulo: string;
  sector: string;
  municipio: string;
  sueldoMin: number | null;
  sueldoMax: number | null;
  turno: string | null;
  empresaNombre: string;
};

export type ConteoPublico = { sector: string; municipio: string; total: number };

export type RepositorioVistaPrevia = {
  /** Cuántas hay por sector y municipio, contándolas todas. */
  conteo(): Promise<ConteoPublico[]>;
  /** Las más nuevas de un sector, primero las de esos municipios. */
  publicadas(limite: number, sector: string, municipios: string[]): Promise<VacantePublica[]>;
};

type Fila = {
  titulo: string;
  sector: string;
  municipio: string | null;
  sueldo_min: number | null;
  sueldo_max: number | null;
  turno: string | null;
  empresa_nombre: string;
};

function fallo(error: { code: string }): never {
  console.error("vista_previa_fallo", { codigo: error.code });
  throw new Error("Falló la vista previa de vacantes");
}

export function crearRepositorioVistaPrevia(env: object): RepositorioVistaPrevia {
  return {
    async conteo() {
      const { data, error } = await clienteDeServicio(env).rpc("conteo_para_visitantes");
      if (error) fallo(error);
      return (data as { sector: string; municipio: string | null; total: number }[]).map((f) => ({
        ...f,
        municipio: f.municipio ?? "",
      }));
    },

    async publicadas(limite, sector, municipios) {
      const { data, error } = await clienteDeServicio(env).rpc("vacantes_para_visitantes", {
        p_limite: limite,
        p_sector: sector,
        p_municipios: municipios,
      });
      if (error) fallo(error);
      return (data as Fila[]).map((f) => ({
        titulo: f.titulo,
        sector: f.sector,
        municipio: f.municipio ?? "",
        sueldoMin: f.sueldo_min,
        sueldoMax: f.sueldo_max,
        turno: f.turno,
        empresaNombre: f.empresa_nombre,
      }));
    },
  };
}
