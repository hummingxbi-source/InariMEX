import type { RepositorioEmpresaDeVacante } from "../repositorios/empresa-de-vacante";
import type { DatosDeLaEmpresa, DatosDelPerfil, VacanteDelPerfil } from "../tipos";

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

/** El perfil de la empresa que ve el candidato (EMPRESA-CIERRE 4.6, D-137). Sin ids ni datos fiscales. */
export type PerfilDeEmpresa = Pick<
  DatosDelPerfil,
  "sector" | "descripcion" | "tieneLogo" | "verificada"
> & {
  nombre: string;
  /** Todos los domicilios que se enseñan ya se revisaron. */
  domiciliosVerificados: boolean;
  sucursales: {
    /** null con un solo local: no se habla de sucursales (RF-103). */
    nombre: string | null;
    domicilio: string | null;
    municipio: string | null;
    vacantes: VacanteDelPerfil[];
  }[];
};

/** Primero la sucursal de la vacante que estaba viendo; las que no tienen vacantes no salen. */
export function aPerfilDeEmpresa(d: DatosDelPerfil): PerfilDeEmpresa {
  const conVacantes = d.sucursales
    .map((s) => ({
      ...s,
      vacantes: d.vacantes
        .filter((v) => v.sucursalId === s.id)
        .map(({ sucursalId: _, ...vacante }) => vacante),
    }))
    .filter((s) => s.vacantes.length > 0)
    .sort((a, b) => Number(b.id === d.sucursalId) - Number(a.id === d.sucursalId));
  return {
    nombre: d.nombreComercial,
    sector: d.sector,
    descripcion: d.descripcion,
    tieneLogo: d.tieneLogo,
    verificada: d.verificada,
    domiciliosVerificados: conVacantes.every((s) => s.domicilio && s.domicilioVerificado),
    sucursales: conVacantes.map((s) => ({
      nombre:
        s.nombreCorto || s.nombrePropio
          ? nombreDeSucursal({ ...s, nombreComercial: d.nombreComercial })
          : null,
      domicilio: s.domicilio,
      municipio: s.municipio,
      vacantes: s.vacantes,
    })),
  };
}

export function crearServicioEmpresaDeVacante({ repo }: { repo: RepositorioEmpresaDeVacante }) {
  return {
    /** null si el candidato ya no puede ver la vacante. */
    async deVacante(vacanteId: string): Promise<EmpresaDeVacante | null> {
      const datos = await repo.deVacante(vacanteId);
      return datos && aEmpresaDeVacante(datos);
    },

    /** null si el candidato ya no puede ver esa vacante. */
    async perfil(vacanteId: string): Promise<PerfilDeEmpresa | null> {
      const datos = await repo.perfil(vacanteId);
      return datos && aPerfilDeEmpresa(datos);
    },
  };
}
