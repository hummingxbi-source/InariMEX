import { EntradaInvalida } from "../../../nucleo";
import type { RechazoPrueba, RepositorioPlanes } from "../repositorios/planes";
import type { EstadoDelPlan, PlanDelCatalogo } from "../tipos";

/**
 * Planes y prueba gratis (RF-50, RF-51). Las PANTALLAS y los LÍMITES son de B; el cobro recurrente
 * (pasarela) es de C. Aquí solo el catálogo, el estado y activar la prueba de 14 días.
 */
export type DependenciasPlanes = { repo: RepositorioPlanes };

const PRUEBA: Record<RechazoPrueba, string> = {
  sin_permiso: "Solo quien administra la cuenta puede activar la prueba.",
  plan_no_disponible: "Ese plan no ofrece prueba gratis.",
  prueba_usada: "Ya usaste la prueba gratis de tu empresa.",
  transicion_invalida: "Ya tienes un plan en curso.",
  empresa_sin_verificar: "Primero verifica tu empresa para activar la prueba.",
};

export function crearServicioPlanes({ repo }: DependenciasPlanes) {
  return {
    async resumen(): Promise<{ catalogo: PlanDelCatalogo[]; plan: EstadoDelPlan | null }> {
      const [catalogo, plan] = await Promise.all([repo.catalogo(), repo.miPlan()]);
      return { catalogo, plan };
    },

    async activarPrueba(planId: string): Promise<void> {
      const r = await repo.activarPrueba(planId);
      if (!r.ok) throw new EntradaInvalida({ formulario: PRUEBA[r.motivo] });
    },
  };
}

export type ServicioPlanes = ReturnType<typeof crearServicioPlanes>;
