import { NoEncontrado } from "../../../nucleo";
import type { RepositorioInvitaciones } from "../repositorios/invitaciones";
import type { DatosDeLaInvitacion } from "../tipos";
import { nombreDeSucursal } from "./empresa-de-vacante";

/** Una invitación como la ve el candidato (RF-116). */
export type Invitacion = Pick<
  DatosDeLaInvitacion,
  "id" | "vacanteId" | "titulo" | "tieneLogo" | "venceEn"
> & {
  /** "Hospital Jardín Neza", igual que en el detalle de la vacante. */
  empresaNombre: string;
  /** La organización: de ahí salen el color y las iniciales, como en las listas. */
  marca: string;
};

const aInvitacion = (d: DatosDeLaInvitacion): Invitacion => ({
  id: d.id,
  vacanteId: d.vacanteId,
  titulo: d.titulo,
  tieneLogo: d.tieneLogo,
  venceEn: d.venceEn,
  empresaNombre: nombreDeSucursal(d),
  marca: d.nombreComercial,
});

/**
 * RF-116 · Invitaciones de empresas. Tres salidas: postularse (el flujo normal; la base la marca
 * aceptada), "No me interesa", o dejar que venza a los 14 días.
 */
export function crearServicioInvitaciones({ repo }: { repo: RepositorioInvitaciones }) {
  return {
    async vigentes(): Promise<Invitacion[]> {
      return (await repo.vigentes()).map(aInvitacion);
    },

    /** La de una vacante, para avisarlo en su detalle. */
    async deVacante(vacanteId: string): Promise<Invitacion | null> {
      const suya = (await repo.vigentes()).find((i) => i.vacanteId === vacanteId);
      return suya ? aInvitacion(suya) : null;
    },

    /** "No me interesa". La empresa ve "No aceptó", sin motivo. Una ajena o ya contestada da 404. */
    async rechazar(id: string): Promise<void> {
      if (!(await repo.rechazar(id))) throw new NoEncontrado();
    },
  };
}
