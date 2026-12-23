import {
  type DatosLlamada,
  type DatosResolucion,
  type DatosRevision69b,
  type DatosSeguridad,
  esquemaBuscarEmpresa,
} from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import {
  type Anotacion,
  type Archivo,
  type Coincidencia69b,
  type EmpresaCerrada,
  type EmpresaEncontrada,
  type EmpresaRevisada,
  type EnCola,
  type EnLista69b,
  type EventoSeguridad,
  type RepositorioVerificaciones,
  ResolucionRechazada,
  type Responsable,
  type RfcRevisado,
  type SucursalRevisada,
  type TipoRevision,
} from "../repositorios/verificacion";

/**
 * Cola de verificación de empresas (RF-95 a RF-97, EMPRESA-CIERRE 2.1). La base exige al
 * administrador con segundo factor en cada paso; aquí se arma el expediente, se cuida que se decida
 * sobre lo que se vio y se borran los documentos personales al resolver.
 */
export type PorRevisar = {
  tipo: TipoRevision;
  id: string;
  /** Cambia si la empresa vuelve a enviar o cambia lo que está en revisión. */
  version: string;
};

export type ExpedienteDeEmpresa = {
  empresa: EmpresaRevisada;
  rfcs: (Omit<RfcRevisado, "constanciaRuta"> & { conConstancia: boolean })[];
  sucursales: SucursalRevisada[];
  responsables: Responsable[];
  historial: Anotacion[];
  eventosSeguridad: EventoSeguridad[];
  /** Con qué se comprobó a quien registra. `dominio` solo si usó un correo propio. */
  identidad: { dominio: string | null; frente: boolean; reverso: boolean };
  avisos: { mismoNombre: string[]; mismoRfc: string[]; cerradas: EmpresaCerrada[] };
  lista69b: {
    corte: string | null;
    /** Falso si no la hemos descargado o ya es vieja: hay que buscar a mano. */
    alDia: boolean;
    encontrados: EnLista69b[];
    /** Ya verificada, apareció en la lista y nadie lo ha revisado. */
    sinRevisar: EnLista69b[];
  };
  /** Lo que toca decidir ahora, o null si no hay nada pendiente. */
  porRevisar: PorRevisar | null;
  /** Cuántas cosas esperan decisión en esta empresa. */
  pendientes: number;
  /** Quedaron documentos personales que ya se debían borrar. */
  documentosPorBorrar: boolean;
};

export type Documento = { bytes: ArrayBuffer; tipoMime: string };

export const MENSAJES_VERIFICACION = {
  cambio:
    "La empresa cambió sus datos o alguien ya resolvió esto. Revisa otra vez antes de decidir.",
  motivo: "Escribe el motivo. La empresa lo va a leer",
  seguridad: "Alguien ya cambió el estado de esta empresa. Revisa cómo está antes de decidir.",
} as const;

/** La tarea corre cada semana: más que esto son varias fallas seguidas. */
const DIAS_69B_AL_DIA = 30;

const LADOS = ["frente", "reverso"];
const esLado = (d: string): d is "frente" | "reverso" => LADOS.includes(d);

export function crearServicioVerificaciones(repo: RepositorioVerificaciones) {
  async function leer(empresaId: string) {
    const empresa = await repo.empresa(empresaId);
    if (!empresa) throw new NoEncontrado();
    const [rfcs, sucursales, historial, identificacion, constancias] = await Promise.all([
      repo.rfcs(empresaId),
      repo.sucursales(empresaId),
      repo.historial(empresaId),
      repo.archivos("identificaciones", empresaId),
      repo.archivos("constancias-fiscales", empresaId),
    ]);
    return { empresa, rfcs, sucursales, historial, identificacion, constancias };
  }
  type Leido = Awaited<ReturnType<typeof leer>>;

  function pendientesDe({ empresa, rfcs, sucursales, historial, constancias }: Leido) {
    if (empresa.estado === "en_revision") {
      const envio = historial.find((h) => h.tipo === "resolucion" && h.resultado === "enviada");
      const version = String(envio?.id ?? "sin-envio");
      return [{ tipo: "organizacion", id: empresa.id, version }] satisfies PorRevisar[];
    }
    if (empresa.estado !== "verificada") return [];
    const lista: PorRevisar[] = [];
    for (const r of rfcs) {
      if (r.estado !== "pendiente" || !r.constanciaRuta) continue;
      const archivo = constancias.find((a) => `${empresa.id}/${a.nombre}` === r.constanciaRuta);
      lista.push({
        tipo: "rfc",
        id: r.id,
        version: `${r.actualizadoEn}|${archivo?.actualizadoEn ?? ""}`,
      });
    }
    for (const s of sucursales) {
      if (s.estado !== "pendiente" || !s.domicilio || !s.cp) continue;
      lista.push({ tipo: "sucursal", id: s.id, version: s.actualizadoEn });
    }
    return lista;
  }

  /** Documentos personales que ya no hacen falta: la INE y la constancia de persona física. */
  function porBorrar({ empresa, rfcs, historial, identificacion }: Leido) {
    const resuelta = historial.find(
      (h) =>
        h.tipo === "resolucion" && !h.parteId && ["aprobada", "rechazada"].includes(h.resultado),
    );
    // Una empresa rechazada puede subir una INE nueva para volver a solicitar: esa no se toca.
    const yaRevisado = (a: Archivo) =>
      empresa.estado === "verificada" ||
      (empresa.estado === "rechazada" &&
        !!resuelta &&
        Date.parse(a.actualizadoEn) <= Date.parse(resuelta.fecha));
    return {
      identificacion: identificacion
        .filter((a) => LADOS.includes(a.nombre) && yaRevisado(a))
        .map((a) => a.nombre),
      constancias: rfcs.filter(
        (r) => r.persona === "fisica" && r.estado !== "pendiente" && r.constanciaRuta,
      ),
    };
  }

  const hayPorBorrar = (p: ReturnType<typeof porBorrar>) =>
    p.identificacion.length + p.constancias.length > 0;

  async function borrarDocumentos(empresaId: string): Promise<void> {
    const pendiente = porBorrar(await leer(empresaId));
    if (pendiente.identificacion.length) {
      await repo.quitar("identificaciones", empresaId, pendiente.identificacion);
      await repo.identificacionBorrada(empresaId);
    }
    for (const rfc of pendiente.constancias) {
      const nombre = rfc.constanciaRuta?.slice(empresaId.length + 1) ?? "";
      await repo.quitar("constancias-fiscales", empresaId, [nombre]);
      await repo.constanciaBorrada(rfc.id);
    }
  }

  return {
    borrarDocumentos,

    /** Lo que espera decisión, de lo más antiguo a lo más nuevo, y los borrados que fallaron. */
    async cola(): Promise<{
      porRevisar: EnCola[];
      porBorrar: { id: string; nombre: string }[];
      en69b: Coincidencia69b[];
      detenidas: EmpresaEncontrada[];
    }> {
      const [empresas, sucursales, rfcs, conIne, conConstancia, en69b, detenidas] =
        await Promise.all([
          repo.empresasEnRevision(),
          repo.sucursalesPendientes(),
          repo.rfcPendientes(),
          repo.resueltasConIdentificacion(),
          repo.resueltasConConstancia(),
          repo.coincidencias69b(),
          repo.detenidas(),
        ]);
      const candidatas = new Map([...conIne, ...conConstancia].map((e) => [e.id, e]));
      const confirmadas = [];
      for (const e of [...candidatas.values()].slice(0, 20)) {
        if (hayPorBorrar(porBorrar(await leer(e.id)))) confirmadas.push(e);
      }
      return {
        porRevisar: [...empresas, ...sucursales, ...rfcs].sort(
          (a, b) => Date.parse(a.desde) - Date.parse(b.desde),
        ),
        porBorrar: confirmadas,
        en69b,
        detenidas,
      };
    },

    async expediente(empresaId: string, revisar?: string | null): Promise<ExpedienteDeEmpresa> {
      const leido = await leer(empresaId);
      const { empresa, rfcs, sucursales, historial, identificacion, constancias } = leido;
      const claves = rfcs.map((r) => r.rfc);
      const [
        responsables,
        mismoNombre,
        mismoRfc,
        cerradas,
        lista,
        encontrados,
        sinRevisar,
        eventosSeguridad,
      ] = await Promise.all([
        repo.responsables(empresaId),
        repo.mismoNombre(empresaId, empresa.nombre),
        repo.mismoRfc(empresaId, claves),
        repo.cerradasConRfc(claves),
        repo.lista69b(),
        repo.enLista69b(claves),
        repo.coincidencias69b(empresaId),
        repo.eventosSeguridad(empresaId),
      ]);
      const pendientes = pendientesDe(leido);
      const comprobante = historial.find((h) => h.tipo === "correo_empresa" || h.tipo === "ine");
      const hay = (nombre: string) => identificacion.some((a) => a.nombre === nombre);
      return {
        empresa,
        rfcs: rfcs.map(({ constanciaRuta, ...r }) => ({
          ...r,
          conConstancia: constancias.some((a) => `${empresaId}/${a.nombre}` === constanciaRuta),
        })),
        sucursales,
        responsables,
        historial,
        eventosSeguridad,
        identidad: {
          dominio: comprobante?.tipo === "correo_empresa" ? comprobante.nota : null,
          frente: hay("frente"),
          reverso: hay("reverso"),
        },
        avisos: { mismoNombre, mismoRfc, cerradas },
        lista69b: {
          corte: lista?.corte ?? null,
          alDia:
            !!lista && Date.now() - Date.parse(lista.revisadaEn) < DIAS_69B_AL_DIA * 86_400_000,
          encontrados,
          sinRevisar,
        },
        porRevisar: pendientes.find((p) => p.id === revisar) ?? pendientes[0] ?? null,
        pendientes: pendientes.length,
        documentosPorBorrar: hayPorBorrar(porBorrar(leido)),
      };
    },

    /**
     * `documento`: "frente", "reverso" o el id del RFC de la constancia. Si no se puede anotar en la
     * bitácora quién lo abrió, no se entrega.
     */
    async documento(empresaId: string, documento: string): Promise<Documento> {
      let archivo: Documento | null = null;
      if (esLado(documento)) {
        archivo = await repo.leer("identificaciones", `${empresaId}/${documento}`);
      } else {
        const rfc = (await repo.rfcs(empresaId)).find((r) => r.id === documento);
        if (rfc?.constanciaRuta) {
          archivo = await repo.leer("constancias-fiscales", rfc.constanciaRuta);
        }
      }
      if (!archivo) throw new NoEncontrado();
      await repo.documentoAbierto(empresaId, esLado(documento) ? documento : "constancia");
      return archivo;
    },

    /**
     * Guarda la decisión y borra los documentos personales. Si el borrado falla, la decisión queda y
     * `borrado` es false: la cola lo sigue mostrando hasta que se logre.
     */
    async resolver(empresaId: string, datos: DatosResolucion): Promise<{ borrado: boolean }> {
      const actual = pendientesDe(await leer(empresaId)).find(
        (p) => p.tipo === datos.tipo && p.id === datos.id,
      );
      if (!actual || actual.version !== datos.version) {
        throw new EntradaInvalida({ formulario: MENSAJES_VERIFICACION.cambio });
      }
      try {
        await repo.resolver(datos.tipo, datos.id, datos.resultado, datos.nota);
      } catch (error) {
        if (!(error instanceof ResolucionRechazada)) throw error;
        if (error.pista === "falta_motivo") {
          throw new EntradaInvalida({ nota: MENSAJES_VERIFICACION.motivo });
        }
        throw new EntradaInvalida({ formulario: MENSAJES_VERIFICACION.cambio });
      }
      try {
        await borrarDocumentos(empresaId);
        return { borrado: true };
      } catch {
        return { borrado: false };
      }
    },

    /** Null si el texto es muy corto para buscar. */
    async buscar(texto: string | null): Promise<EmpresaEncontrada[] | null> {
      const { data } = esquemaBuscarEmpresa.safeParse(texto);
      return data ? repo.buscar(data) : null;
    },

    /** Pausa, suspende o reactiva la empresa completa. La base le avisa. */
    async cambiarSeguridad(empresaId: string, datos: DatosSeguridad): Promise<void> {
      const empresa = await repo.empresa(empresaId);
      if (!empresa) throw new NoEncontrado();
      const cambio = new EntradaInvalida({ formulario: MENSAJES_VERIFICACION.seguridad });
      if (empresa.seguridad !== datos.desde) throw cambio;
      try {
        await repo.cambiarSeguridad(empresaId, datos.estado, datos.nota);
      } catch (error) {
        if (error instanceof ResolucionRechazada) throw cambio;
        throw error;
      }
    },

    async revisar69b(empresaId: string, datos: DatosRevision69b): Promise<void> {
      if (!(await repo.empresa(empresaId))) throw new NoEncontrado();
      await repo.anotarRevision69b(empresaId, datos.nota);
    },

    async anotarLlamada(empresaId: string, datos: DatosLlamada): Promise<void> {
      if (!(await repo.empresa(empresaId))) throw new NoEncontrado();
      await repo.anotarLlamada(empresaId, datos.resultado, datos.nota);
    },
  };
}
