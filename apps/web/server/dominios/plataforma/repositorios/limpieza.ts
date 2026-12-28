import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

export type ArchivoPorLimpiar = { bucket: string; ruta: string };

export type Olvidados = {
  cuentas: number;
  accesos: number;
  avisos: number;
  sesiones: number;
  fallidas: number;
};

export type RepositorioLimpieza = {
  porLimpiar(): Promise<ArchivoPorLimpiar[]>;
  /** Devuelve cuántos se borraron de verdad. */
  quitar(bucket: string, rutas: string[]): Promise<number>;
  terminar(archivos: number): Promise<{ empresas: number; fallidas: number }>;
  /** Lo que cumplió su plazo sin tener archivos (docs/DATOS-PERSONALES.md). */
  olvidar(): Promise<Olvidados>;
};

/**
 * Limpieza diaria. Usa la llave de servicio porque corre sin sesión. Solo borra los archivos que la
 * base le entrega. REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export function crearRepositorioLimpieza(env: object): RepositorioLimpieza {
  const cliente = clienteDeServicio(env);
  return {
    async porLimpiar() {
      const { data, error } = await cliente.rpc("archivos_por_limpiar");
      if (error) throw new Error(`Falló archivos_por_limpiar: ${error.code}`);
      return (data ?? []) as ArchivoPorLimpiar[];
    },
    async quitar(bucket, rutas) {
      const { data, error } = await cliente.storage.from(bucket).remove(rutas);
      // Sin rutas: llevan el identificador de una persona (RNF-38).
      if (error) throw new Error(`No se pudieron borrar archivos de ${bucket}: ${error.name}`);
      return data?.length ?? 0;
    },
    async terminar(archivos) {
      const { data, error } = await cliente.rpc("terminar_limpieza", { p_archivos: archivos });
      if (error) throw new Error(`Falló terminar_limpieza: ${error.code}`);
      return data as { empresas: number; fallidas: number };
    },
    async olvidar() {
      const { data, error } = await cliente.rpc("olvidar_vencidos");
      if (error) throw new Error(`Falló olvidar_vencidos: ${error.code}`);
      return data as Olvidados;
    },
  };
}
