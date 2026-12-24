import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { EstadoDelPlan, PlanDelCatalogo } from "../tipos";

/**
 * Planes y prueba gratis (RF-50, RF-51) con el token de la empresa. El catálogo se lee de `planes`;
 * el estado y los límites, de `mi_plan()`; la prueba se activa con `activar_prueba_gratis`. El cobro
 * recurrente (pasarela) es de C: aquí no hay montos cobrados ni datos de tarjeta.
 */
export type RechazoPrueba =
  | "sin_permiso"
  | "plan_no_disponible"
  | "prueba_usada"
  | "transicion_invalida"
  | "empresa_sin_verificar";

export type RepositorioPlanes = {
  catalogo(): Promise<PlanDelCatalogo[]>;
  miPlan(): Promise<EstadoDelPlan | null>;
  activarPrueba(planId: string): Promise<{ ok: true } | { ok: false; motivo: RechazoPrueba }>;
};

type Fila = Record<string, unknown>;

function fallo(operacion: string, error: { code?: string }): never {
  console.error("empresa_planes_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioPlanes(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioPlanes {
  return {
    async catalogo() {
      const { data, error } = await cliente
        .from("planes")
        .select(
          "id, nombre, orden, precio_centavos, vacantes_max, perfiles_mes, usuarios_max, destacadas, exploracion, incluye_prueba",
        )
        .order("orden", { ascending: true });
      if (error) fallo("catalogo_planes", error);
      return ((data ?? []) as Fila[]).map((p) => ({
        id: p.id as string,
        nombre: p.nombre as string,
        precioCentavos: p.precio_centavos as number,
        vacantesMax: (p.vacantes_max as number | null) ?? null,
        perfilesMes: (p.perfiles_mes as number | null) ?? null,
        usuariosMax: (p.usuarios_max as number | null) ?? null,
        destacadas: (p.destacadas as number | null) ?? 0,
        exploracion: Boolean(p.exploracion),
        incluyePrueba: Boolean(p.incluye_prueba),
      }));
    },

    async miPlan() {
      const { data, error } = await cliente.rpc("mi_plan").maybeSingle();
      if (error) fallo("mi_plan", error);
      if (!data) return null;
      const f = data as Fila;
      return {
        estado: f.estado as EstadoDelPlan["estado"],
        venceEn: (f.vence_en as string | null) ?? null,
        planId: (f.plan_id as string | null) ?? null,
        planNombre: (f.plan_nombre as string | null) ?? null,
        soyDueno: Boolean(f.soy_dueno),
        pruebaUsada: Boolean(f.prueba_usada),
        vacantesMax: (f.vacantes_max as number | null) ?? null,
        perfilesMes: (f.perfiles_mes as number | null) ?? null,
        usuariosMax: (f.usuarios_max as number | null) ?? null,
        exploracion: Boolean(f.exploracion),
        vacantesActivas: (f.vacantes_activas as number | null) ?? 0,
        perfilesMesUsados: (f.perfiles_mes_usados as number | null) ?? 0,
        usuarios: (f.usuarios as number | null) ?? 0,
      };
    },

    async activarPrueba(planId) {
      const { error } = await cliente.rpc("activar_prueba_gratis", { p_plan_id: planId });
      if (!error) return { ok: true };
      const pista = error.hint as RechazoPrueba | undefined;
      if (
        pista === "sin_permiso" ||
        pista === "plan_no_disponible" ||
        pista === "prueba_usada" ||
        pista === "transicion_invalida" ||
        pista === "empresa_sin_verificar"
      ) {
        return { ok: false, motivo: pista };
      }
      fallo("activar_prueba_gratis", error);
    },
  };
}
