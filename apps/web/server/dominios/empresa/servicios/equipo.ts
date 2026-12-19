import type { DatosAsignar, DatosInvitar } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado, Prohibido } from "../../../nucleo";
import type { RepositorioDocumentos } from "../repositorios/documentos";
import type { RepositorioEmpresa } from "../repositorios/empresa";
import { CambioDeEquipoRechazado, type RepositorioEquipo } from "../repositorios/equipo";
import type { RepositorioVerificacion } from "../repositorios/verificacion";
import { type MiEmpresa, type PersonaDeEquipo, SinEmpresa, type Sucursal } from "../tipos";

/**
 * Equipo de la empresa (RF-104) y las dos formas de entrar a una que ya existe (RF-110): con
 * invitación o pidiendo acceso. El dueño maneja a todos; el encargado, a los reclutadores de sus
 * sucursales; el reclutador, a nadie. La base repite cada regla.
 */
const MENSAJES: Record<string, string> = {
  sin_permiso: "Pide al dueño de la cuenta que haga este cambio.",
  ultimo_dueno: "La cuenta necesita al menos un dueño. Nombra a otro antes de este cambio.",
  falta_sucursal: "Elige al menos una sucursal.",
  invitacion_no_valida: "Esta invitación venció o ya se usó. Pide que te manden otra.",
  ya_tiene_empresa: "Esa cuenta ya pertenece a una empresa.",
  empresa_no_encontrada:
    "No encontramos una empresa verificada con ese RFC. Revísalo o registra tu empresa.",
  ya_solicitado: "Ya tienes una solicitud pendiente.",
  registro_en_uso: "Tu registro ya tiene información, así que no podemos cambiarte de empresa.",
};

async function explicando<T>(operacion: Promise<T>, campo = "formulario"): Promise<T> {
  try {
    return await operacion;
  } catch (error) {
    if (!(error instanceof CambioDeEquipoRechazado)) throw error;
    throw new EntradaInvalida({
      [campo]: MENSAJES[error.pista ?? ""] ?? "No pudimos hacer el cambio. Intenta de nuevo.",
    });
  }
}

export function crearServicioEquipo(deps: {
  empresas: Pick<RepositorioEmpresa, "obtenerMia">;
  sucursales: Pick<RepositorioVerificacion, "sucursales">;
  repo: RepositorioEquipo;
  documentos: Pick<RepositorioDocumentos, "listar" | "quitar">;
}) {
  const { empresas, repo } = deps;

  /** La empresa de quien pide, si su rol maneja equipo. */
  async function exigirMando(usuarioId: string): Promise<MiEmpresa> {
    const empresa = await empresas.obtenerMia(usuarioId);
    if (!empresa) throw new SinEmpresa();
    if (empresa.rol === "reclutador") throw new Prohibido();
    return empresa;
  }

  async function exigirDueno(usuarioId: string): Promise<MiEmpresa> {
    const empresa = await exigirMando(usuarioId);
    if (empresa.rol !== "dueno") throw new Prohibido();
    return empresa;
  }

  /** Con una sola sucursal no se pregunta: es esa. */
  async function sucursalesPara(
    empresa: MiEmpresa,
    { rol, sucursales }: DatosAsignar,
  ): Promise<string[]> {
    if (rol === "dueno") return [];
    const suyas = await deps.sucursales.sucursales(empresa.id);
    const elegidas = suyas.length === 1 ? suyas.map((s) => s.id) : sucursales;
    if (elegidas.length === 0) throw new EntradaInvalida({ sucursales: "Elige la sucursal" });
    if (!elegidas.every((id) => suyas.some((s) => s.id === id))) {
      throw new EntradaInvalida({ sucursales: "Elige una sucursal de la lista" });
    }
    return elegidas;
  }

  /** Invitar y aceptar asignan una sucursal; las demás se agregan al editar a la persona. */
  async function unaSucursal(empresa: MiEmpresa, datos: DatosAsignar): Promise<string | null> {
    const elegidas = await sucursalesPara(empresa, datos);
    if (elegidas.length > 1) {
      throw new EntradaInvalida({
        sucursales: "Elige una para empezar. Después puedes agregarle más.",
      });
    }
    return elegidas[0] ?? null;
  }

  async function ver(usuarioId: string) {
    const empresa = await exigirMando(usuarioId);
    const [personas, invitaciones, solicitudes, sucursales] = await Promise.all([
      repo.personas(),
      repo.invitaciones(empresa.id),
      empresa.rol === "dueno" ? repo.solicitudes() : [],
      deps.sucursales.sucursales(empresa.id),
    ]);
    return { empresa, personas, invitaciones, solicitudes, sucursales };
  }

  return {
    ver,

    /** Cuántas personas esperan respuesta. Solo el dueño las ve; los demás, cero. */
    async solicitudesPendientes(empresa: MiEmpresa): Promise<number> {
      return empresa.rol === "dueno" ? (await repo.solicitudes()).length : 0;
    },

    /** Una persona del equipo que quien pide puede cambiar o quitar. */
    async persona(
      usuarioId: string,
      perfilId: string,
    ): Promise<{ empresa: MiEmpresa; persona: PersonaDeEquipo; sucursales: Sucursal[] }> {
      const { empresa, personas, sucursales } = await ver(usuarioId);
      const persona = personas.find((p) => p.id === perfilId);
      if (!persona || (empresa.rol !== "dueno" && persona.rol !== "reclutador")) {
        throw new NoEncontrado();
      }
      return { empresa, persona, sucursales };
    },

    async invitar(usuarioId: string, datos: DatosInvitar): Promise<void> {
      const empresa = await exigirMando(usuarioId);
      if (empresa.rol === "encargado" && datos.rol !== "reclutador") {
        throw new EntradaInvalida({ rol: "Como encargado solo puedes invitar reclutadores" });
      }
      const sucursal = await unaSucursal(empresa, datos);
      const personas = await repo.personas();
      if (personas.some((p) => p.correo.toLowerCase() === datos.correo)) {
        throw new EntradaInvalida({ correo: "Esa persona ya está en tu equipo" });
      }
      await explicando(repo.invitar(datos.correo, datos.rol, sucursal));
    },

    async cancelarInvitacion(usuarioId: string, id: string): Promise<void> {
      await exigirMando(usuarioId);
      await explicando(repo.cancelarInvitacion(id));
    },

    async asignar(usuarioId: string, perfilId: string, datos: DatosAsignar): Promise<void> {
      const empresa = await exigirDueno(usuarioId);
      await explicando(repo.asignar(perfilId, datos.rol, await sucursalesPara(empresa, datos)));
    },

    async quitar(usuarioId: string, perfilId: string): Promise<void> {
      await exigirMando(usuarioId);
      await explicando(repo.quitar(perfilId));
    },

    async resolverSolicitud(
      usuarioId: string,
      id: string,
      datos: DatosAsignar | null,
    ): Promise<void> {
      const empresa = await exigirDueno(usuarioId);
      const decision = datos
        ? { rol: datos.rol, sucursalId: await unaSucursal(empresa, datos) }
        : null;
      await explicando(repo.resolverSolicitud(id, decision));
    },

    /** Lo que ve una cuenta que todavía no tiene empresa. */
    async misEntradas() {
      const [invitaciones, solicitud] = await Promise.all([
        repo.misInvitaciones(),
        repo.miSolicitud(),
      ]);
      return { invitaciones, solicitud };
    },

    aceptarInvitacion: (id: string) => explicando(repo.aceptarInvitacion(id)),

    /** Pide acceso por RFC. Si dejó un registro a medias, lo cambia por la solicitud. */
    async pedirAcceso(usuarioId: string, rfc: string): Promise<string> {
      const aMedias = await empresas.obtenerMia(usuarioId);
      if (!aMedias) return explicando(repo.pedirAcceso(rfc), "rfc");
      try {
        return await repo.descartarYPedirAcceso(rfc);
      } catch (error) {
        const enUso = error instanceof CambioDeEquipoRechazado && error.pista === "registro_en_uso";
        if (!enUso) return explicando(Promise.reject(error), "rfc");
      }
      // La empresa existe, pero ya había subido documentos: se quitan y se intenta otra vez.
      for (const bucket of ["constancias-fiscales", "identificaciones"] as const) {
        const rutas = (await deps.documentos.listar(bucket, aMedias.id)).map(
          (d) => `${aMedias.id}/${d.nombre}`,
        );
        if (rutas.length > 0) await deps.documentos.quitar(bucket, rutas);
      }
      return explicando(repo.descartarYPedirAcceso(rfc), "rfc");
    },
  };
}

export type ServicioEquipo = ReturnType<typeof crearServicioEquipo>;
