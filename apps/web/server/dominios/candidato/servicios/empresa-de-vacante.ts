import type { RepositorioEmpresaDeVacante } from "../repositorios/empresa-de-vacante";
import type { DatosDeLaEmpresa } from "../tipos";

/** Lo que el candidato ve de la empresa en el detalle de una vacante (D-135). */
export type EmpresaDeVacante = {
  /** "Señor Frog's" si la sucursal tiene nombre propio; si no, "Hospital Jardín Neza". */
  nombre: string;
  domicilio: string | null;
  verificada: boolean;
  /** Hay domicilio y ya se revisó: solo entonces se puede decir (sin prometer de más). */
  domicilioVerificado: boolean;
  /**
   * La organización, solo si tiene sucursales: quien administra la cuenta general ve las
   * postulaciones de todas (EMPRESA-REGISTRO 4). Con un solo local no hay nada que avisar.
   */
  cuentaGeneral: string | null;
};

/** El mismo nombre que arma la base en `mis_postulaciones`: si cambia uno, cambia el otro. */
export function nombreDeSucursal(
  e: Pick<DatosDeLaEmpresa, "nombreComercial" | "nombreCorto" | "nombrePropio">,
): string {
  return e.nombrePropio ?? [e.nombreComercial, e.nombreCorto].filter(Boolean).join(" ");
}

export function aEmpresaDeVacante(e: DatosDeLaEmpresa): EmpresaDeVacante {
  return {
    nombre: nombreDeSucursal(e),
    domicilio: e.domicilio,
    verificada: e.verificada,
    domicilioVerificado: e.domicilio !== null && e.domicilioVerificado,
    cuentaGeneral: e.nombreCorto || e.nombrePropio ? e.nombreComercial : null,
  };
}

export function crearServicioEmpresaDeVacante({ repo }: { repo: RepositorioEmpresaDeVacante }) {
  return {
    /** null si el candidato ya no puede ver la vacante. */
    async deVacante(vacanteId: string): Promise<EmpresaDeVacante | null> {
      const datos = await repo.deVacante(vacanteId);
      return datos && aEmpresaDeVacante(datos);
    },
  };
}
