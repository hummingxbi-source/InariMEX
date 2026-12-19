import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/**
 * Vista previa pública de vacantes (antes de crear cuenta). Usa la llave de servicio porque
 * quien la ve todavía no tiene sesión, así que se cuida aquí lo que sale:
 * - Solo vacantes publicadas y vigentes (igual que la política de B para candidatos).
 * - Solo columnas que ya son públicas en el cartel: puesto, sector, municipio, sueldo, turno
 *   y nombre comercial. Nada de ids, dirección, descripción ni datos de la empresa.
 * REQUIERE VISTO BUENO DE C (AGENTS.md, regla 4).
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

type Fila = Record<string, unknown>;

export function crearRepositorioVistaPrevia(env: object): RepositorioVistaPrevia {
  return {
    async publicadas(limite) {
      const { data, error } = await clienteDeServicio(env)
        .from("vacantes")
        .select(
          "titulo, sector, municipio, sueldo_min, sueldo_max, turno, organizaciones ( nombre_comercial )",
        )
        .eq("estado", "publicada")
        // La llave de servicio se salta RLS: aquí se quitan las pausadas por seguridad (D-061).
        .is("oculta_desde", null)
        .gt("vence_en", new Date().toISOString())
        .order("publicada_en", { ascending: false })
        .limit(limite);
      if (error) {
        console.error("vista_previa_fallo", { codigo: error.code });
        throw new Error("Falló la vista previa de vacantes");
      }
      return (data as Fila[]).map((f) => ({
        titulo: String(f.titulo ?? ""),
        sector: String(f.sector ?? ""),
        municipio: String(f.municipio ?? ""),
        sueldoMin: typeof f.sueldo_min === "number" ? f.sueldo_min : null,
        sueldoMax: typeof f.sueldo_max === "number" ? f.sueldo_max : null,
        turno: typeof f.turno === "string" ? f.turno : null,
        empresaNombre: String((f.organizaciones as Fila | null)?.nombre_comercial ?? ""),
      }));
    },
  };
}
