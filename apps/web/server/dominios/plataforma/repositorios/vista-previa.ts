import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/**
 * Vista previa pública de vacantes (antes de crear cuenta). Usa la llave de servicio porque
 * quien la ve todavía no tiene sesión. Qué vacantes salen y con qué datos lo decide la base, en
 * `vacantes_para_visitantes` (D-111): las mismas que vería un candidato, sin ids ni dirección.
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

export type RepositorioVistaPrevia = {
  publicadas(limite: number): Promise<VacantePublica[]>;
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

export function crearRepositorioVistaPrevia(env: object): RepositorioVistaPrevia {
  return {
    async publicadas(limite) {
      const { data, error } = await clienteDeServicio(env).rpc("vacantes_para_visitantes", {
        p_limite: limite,
      });
      if (error) {
        console.error("vista_previa_fallo", { codigo: error.code });
        throw new Error("Falló la vista previa de vacantes");
      }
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
