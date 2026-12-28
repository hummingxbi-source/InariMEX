import type { DatosMoverHeadhunting, DatosPersonaDeTerna } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RepositorioHeadhunting } from "../repositorios/headhunting";
import { ResolucionRechazada } from "../repositorios/verificacion";

const AL_MOVER: Record<string, Record<string, string>> = {
  transicion_invalida: { formulario: "Alguien ya la movió. Revisa cómo quedó." },
  terna_vacia: { formulario: "Agrega al menos a una persona antes de mandar la terna." },
};

/** La regla y el campo donde se corrige. */
const EN_SU_CAMPO: Record<string, Record<string, string>> = {
  transicion_invalida: {
    formulario: "La terna solo se cambia mientras está en búsqueda. Revisa cómo quedó.",
  },
  terna_llena: { formulario: "La terna ya tiene 3 personas. Quita a una para agregar a otra." },
  sin_cuenta: { correo: "No hay un candidato con ese correo. Déjalo vacío si no tiene cuenta." },
  ya_en_terna: { correo: "Esa persona ya está en la terna." },
};

async function conReglas(
  hacer: () => Promise<void>,
  reglas: Record<string, Record<string, string>>,
) {
  try {
    await hacer();
  } catch (error) {
    const campos = error instanceof ResolucionRechazada ? reglas[error.pista] : undefined;
    throw campos ? new EntradaInvalida(campos) : error;
  }
}

/** Solicitudes de headhunting en el panel (RF-71, RF-72). */
export function crearServicioHeadhunting(repo: RepositorioHeadhunting) {
  return {
    lista: () => repo.lista(),

    /** Lo que espera a un administrador, para "Por revisar". */
    async cola() {
      return (await repo.lista()).flatMap((s) =>
        s.espera && s.desde
          ? [{ tipo: s.espera, id: s.id, empresa: s.empresa, detalle: s.puesto, desde: s.desde }]
          : [],
      );
    },

    async ver(id: string) {
      const solicitud = await repo.ver(id);
      if (!solicitud) throw new NoEncontrado();
      return solicitud;
    },

    mover: (id: string, datos: DatosMoverHeadhunting) =>
      conReglas(() => repo.mover(id, datos), AL_MOVER),

    ponerEnTerna: (id: string, datos: DatosPersonaDeTerna) =>
      conReglas(() => repo.poner(id, datos), EN_SU_CAMPO),

    quitarDeTerna: (id: string, posicion: number) =>
      conReglas(() => repo.quitar(id, posicion), EN_SU_CAMPO),

    async anotar(id: string, nota: string): Promise<void> {
      await this.ver(id);
      await repo.anotar(id, nota);
    },
  };
}
