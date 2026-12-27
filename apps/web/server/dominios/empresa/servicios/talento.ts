import { EntradaInvalida } from "../../../nucleo";
import type {
  FiltrosTalento,
  RechazoInvitar,
  RechazoVerCv,
  RepositorioTalento,
} from "../repositorios/talento";
import type { CvDePostulante, ResumenTalento } from "../tipos";

/**
 * Base de talentos (RF-45, RF-116). La base valida el permiso y los topes; aquí se traducen a un
 * mensaje claro. Abrir el CV gasta del límite del plan.
 */
export type DependenciasTalento = { repo: RepositorioTalento };

const VER_CV: Record<RechazoVerCv, string> = {
  sin_permiso: "No puedes abrir este CV. Revisa que tu empresa esté verificada y con plan.",
  tope_diario: "Llegaste al tope de CV que puedes abrir hoy. Vuelve mañana.",
  tope_de_prueba: "Ya usaste los CV que incluye tu prueba gratis. Elige un plan para seguir.",
};

const INVITAR: Record<RechazoInvitar, string> = {
  sin_permiso: "No puedes invitar a esta persona ahora.",
  vacante_no_disponible: "Esa vacante ya no está publicada.",
  ya_invitado: "Ya la invitaste o ya se postuló a esa vacante.",
  tope_diario: "Llegaste al tope de invitaciones de hoy.",
  tope_del_candidato: "Esta persona ya recibió muchas invitaciones esta semana.",
};

export function crearServicioTalento({ repo }: DependenciasTalento) {
  return {
    buscar(filtros: FiltrosTalento): Promise<ResumenTalento[]> {
      return repo.buscar(filtros);
    },

    async verCv(candidatoId: string): Promise<CvDePostulante> {
      const r = await repo.verCv(candidatoId);
      if (!r.ok) throw new EntradaInvalida({ formulario: VER_CV[r.motivo] });
      return r.cv;
    },

    async guardar(candidatoId: string, vacanteId?: string): Promise<void> {
      const ok = await repo.guardar(candidatoId, vacanteId);
      if (!ok) {
        throw new EntradaInvalida({
          formulario: "No pudimos guardar a esta persona. Revisa tu plan y tus sucursales.",
        });
      }
    },

    quitar(candidatoId: string): Promise<void> {
      return repo.quitar(candidatoId);
    },

    async invitar(vacanteId: string, candidatoId: string): Promise<void> {
      const r = await repo.invitar(vacanteId, candidatoId);
      if (!r.ok) throw new EntradaInvalida({ formulario: INVITAR[r.motivo] });
    },

    vacantesParaInvitar(): Promise<{ id: string; titulo: string }[]> {
      return repo.vacantesParaInvitar();
    },
  };
}

export type ServicioTalento = ReturnType<typeof crearServicioTalento>;
