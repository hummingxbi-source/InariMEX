import type { DatosDomicilio, DatosFiscales, DatosSucursal } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado, Prohibido } from "../../../nucleo";
import type { RepositorioDocumentos, TipoDocumento } from "../repositorios/documentos";
import type { RepositorioEmpresa } from "../repositorios/empresa";
import { type RepositorioVerificacion, VerificacionRechazada } from "../repositorios/verificacion";
import { type MiEmpresa, type RfcDeEmpresa, SinEmpresa, type Sucursal } from "../tipos";

/**
 * Registro y verificación de la empresa (RF-95, RF-96, RF-110). Solo el dueño de la cuenta captura,
 * sube y envía; su empresa sale de la sesión. La base repite cada regla (RLS, Storage y
 * enviar_a_verificacion).
 */
export const TAMANO_MAXIMO_DOCUMENTO = 10 * 1024 * 1024;

/** Igual que el valor inicial de `verificacion.dias_para_reintentar`. Quien decide es la base. */
const DIAS_PARA_REINTENTAR = 30;
const UN_DIA = 24 * 60 * 60 * 1000;

/** Lo que falta para poder enviar, en el orden de las pantallas. */
export type Pendiente = "fiscales" | "domicilio" | "identificacion";

export type Expediente = {
  empresa: MiEmpresa;
  rfc: RfcDeEmpresa | null;
  sucursales: Sucursal[];
  /** Contrata para varias sucursales: cada una lleva nombre corto. */
  varias: boolean;
  /** Se registró con un correo genérico (Gmail…): hay que pedirle identificación. */
  pideIdentificacion: boolean;
  identificacion: { frente: boolean; reverso: boolean };
  faltan: Pendiente[];
  /** Lo que dijo InariMex si pidió una corrección o rechazó. */
  motivo: string | null;
  /** Rechazada: desde cuándo puede volver a solicitar. Null si ya puede. */
  puedeReintentarEl: string | null;
  /** Los datos de verificación se pueden cambiar hoy. */
  editable: boolean;
};

/** Identifica el formato por sus primeros bytes, no por lo que diga el navegador. */
export function tipoDeDocumento(bytes: Uint8Array): TipoDocumento | null {
  const ascii = (inicio: number, fin: number) =>
    String.fromCharCode(...bytes.subarray(inicio, fin));
  if (ascii(0, 5) === "%PDF-") return "application/pdf";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

function revisarDocumento(campo: string, bytes: Uint8Array): TipoDocumento {
  if (bytes.length > TAMANO_MAXIMO_DOCUMENTO) {
    throw new EntradaInvalida({ [campo]: "El archivo pesa más de 10 MB. Sube uno más ligero." });
  }
  const tipo = tipoDeDocumento(bytes);
  if (!tipo) throw new EntradaInvalida({ [campo]: "Sube un PDF, o una foto JPG o PNG." });
  return tipo;
}

const conDomicilio = (s: Sucursal) => Boolean(s.domicilio && s.municipio && s.cp);

export function crearServicioVerificacion(deps: {
  empresas: Pick<RepositorioEmpresa, "obtenerMia">;
  repo: RepositorioVerificacion;
  documentos: RepositorioDocumentos;
  nuevoId?: () => string;
  ahora?: () => Date;
}) {
  const { empresas, repo, documentos } = deps;
  const nuevoId = deps.nuevoId ?? (() => crypto.randomUUID());
  const ahora = deps.ahora ?? (() => new Date());

  async function expediente(usuarioId: string): Promise<Expediente> {
    const empresa = await empresas.obtenerMia(usuarioId);
    if (!empresa) throw new SinEmpresa();
    if (empresa.rol !== "dueno") throw new Prohibido();
    const estado = empresa.estadoVerificacion;
    const [rfc, sucursales, resolucion, pideIdentificacion] = await Promise.all([
      repo.rfcVigente(empresa.id),
      repo.sucursales(empresa.id),
      repo.ultimaResolucion(empresa.id),
      repo.necesitaIdentificacion(),
    ]);

    let puedeReintentarEl: string | null = null;
    if (estado === "rechazada" && resolucion) {
      const desde = new Date(resolucion.fecha).getTime() + DIAS_PARA_REINTENTAR * UN_DIA;
      if (desde > ahora().getTime()) puedeReintentarEl = new Date(desde).toISOString();
    }
    const editable =
      estado === "sin_datos" ||
      estado === "correccion_pedida" ||
      (estado === "rechazada" && puedeReintentarEl === null);

    const archivos =
      pideIdentificacion && editable ? await documentos.listar("identificaciones", empresa.id) : [];
    const identificacion = {
      frente: archivos.includes("frente"),
      reverso: archivos.includes("reverso"),
    };
    const varias = sucursales.length > 1 || sucursales.some((s) => s.nombreCorto !== null);

    const faltan: Pendiente[] = [];
    if (!rfc?.constanciaRuta) faltan.push("fiscales");
    if (!sucursales.every((s) => conDomicilio(s) && (!varias || s.nombreCorto !== null))) {
      faltan.push("domicilio");
    }
    if (pideIdentificacion && !(identificacion.frente && identificacion.reverso)) {
      faltan.push("identificacion");
    }

    return {
      empresa,
      rfc,
      sucursales,
      varias,
      pideIdentificacion,
      identificacion,
      faltan,
      motivo:
        estado === "correccion_pedida" || estado === "rechazada"
          ? (resolucion?.nota ?? null)
          : null,
      puedeReintentarEl,
      editable,
    };
  }

  /** Nadie cambia los datos que InariMex está revisando o ya aprobó. */
  async function exigirEditable(usuarioId: string): Promise<Expediente> {
    const e = await expediente(usuarioId);
    if (!e.editable) {
      throw new EntradaInvalida({ formulario: "Estos datos ya no se pueden cambiar por ahora." });
    }
    return e;
  }

  return {
    expediente,

    /** Si el registro tendrá el paso de identificación (para contar los pasos). */
    pideIdentificacion: () => repo.necesitaIdentificacion(),

    /**
     * RFC y constancia. Con `parcial` guarda lo que haya ("Guardar y salir"); sin él, la constancia
     * es obligatoria. El archivo se revisa antes de escribir nada.
     */
    async guardarFiscales(
      usuarioId: string,
      captura: { fiscales: DatosFiscales | null; constancia: Uint8Array | null; parcial: boolean },
    ): Promise<void> {
      const e = await exigirEditable(usuarioId);
      const { fiscales, constancia } = captura;
      const tipo = constancia ? revisarDocumento("constancia", constancia) : null;
      if (!captura.parcial && !constancia && !e.rfc?.constanciaRuta) {
        throw new EntradaInvalida({ constancia: "Sube tu Constancia de Situación Fiscal" });
      }
      if (constancia && !fiscales && !e.rfc) {
        throw new EntradaInvalida({ rfc: "Escribe primero el RFC de la constancia" });
      }

      const id = e.rfc?.id ?? nuevoId();
      if (fiscales) {
        try {
          if (e.rfc) await repo.actualizarRfc(id, fiscales);
          else await repo.crearRfc(id, e.empresa.id, fiscales);
        } catch (error) {
          if (error instanceof VerificacionRechazada && error.pista === "repetido") {
            throw new EntradaInvalida({ rfc: "Este RFC ya está registrado en InariMex." });
          }
          throw error;
        }
      }
      if (constancia && tipo) {
        const ruta = `${e.empresa.id}/${id}`;
        await documentos.guardar("constancias-fiscales", ruta, constancia, tipo);
        await repo.ponerConstancia(id, ruta);
      }
    },

    /** Domicilio de quien contrata para una sola sucursal. Devuelve el id de la sucursal. */
    async guardarDomicilio(usuarioId: string, domicilio: DatosDomicilio): Promise<string> {
      const e = await exigirEditable(usuarioId);
      const unica = e.varias ? undefined : e.sucursales[0];
      if (!unica)
        throw new EntradaInvalida({ formulario: "Completa cada sucursal en su pantalla." });
      await repo.actualizarSucursal(unica.id, domicilio);
      return unica.id;
    },

    async guardarIdentificacion(
      usuarioId: string,
      lados: { frente: Uint8Array | null; reverso: Uint8Array | null },
    ): Promise<void> {
      const e = await exigirEditable(usuarioId);
      const campos: Record<string, string> = {};
      const listos: { lado: "frente" | "reverso"; bytes: Uint8Array; tipo: TipoDocumento }[] = [];
      for (const lado of ["frente", "reverso"] as const) {
        const bytes = lados[lado];
        if (!bytes) {
          if (!e.identificacion[lado]) campos[lado] = `Sube el ${lado} de tu identificación`;
          continue;
        }
        try {
          listos.push({ lado, bytes, tipo: revisarDocumento(lado, bytes) });
        } catch (error) {
          if (!(error instanceof EntradaInvalida)) throw error;
          Object.assign(campos, error.campos);
        }
      }
      if (Object.keys(campos).length > 0) throw new EntradaInvalida(campos);
      for (const { lado, bytes, tipo } of listos) {
        await documentos.guardar("identificaciones", `${e.empresa.id}/${lado}`, bytes, tipo);
      }
    },

    /** Manda a revisión. Si algo falta, lo devuelve para que la ruta lleve a esa pantalla. */
    async enviar(usuarioId: string): Promise<{ falta: Pendiente | null }> {
      const e = await exigirEditable(usuarioId);
      if (e.faltan[0]) return { falta: e.faltan[0] };
      try {
        await repo.enviar();
      } catch (error) {
        if (!(error instanceof VerificacionRechazada)) throw error;
        throw new EntradaInvalida({
          formulario:
            error.pista === "espera_para_reintentar"
              ? "Todavía no puedes volver a solicitar. Intenta más adelante."
              : "Guardamos tus datos, pero no pudimos enviarlos. Revisa que esté todo e intenta de nuevo.",
        });
      }
      return { falta: null };
    },

    /**
     * Crea una sucursal o cambia una que todavía no está verificada. Al abrir la segunda, la primera
     * también necesita nombre (`nombreActual`). Devuelve su id.
     */
    async guardarSucursal(
      usuarioId: string,
      sucursalId: string | null,
      datos: DatosSucursal,
    ): Promise<string> {
      const e = await expediente(usuarioId);
      const { nombreActual, ...campos } = datos;
      const actual = sucursalId ? e.sucursales.find((s) => s.id === sucursalId) : undefined;
      if (sucursalId && !actual) throw new NoEncontrado();
      // Una empresa verificada puede abrir otra sucursal; se revisa solo ese domicilio.
      const puede =
        e.editable || (e.empresa.verificada && actual?.estadoVerificacion !== "verificada");
      if (!puede) {
        throw new EntradaInvalida({
          formulario: "Esta sucursal ya no se puede cambiar por ahora.",
        });
      }
      const sinNombre = actual ? undefined : e.sucursales.find((s) => s.nombreCorto === null);
      if (sinNombre && !nombreActual) {
        throw new EntradaInvalida({ nombreActual: "Escribe cómo le dicen a la que ya tienes" });
      }
      const igual = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
      if (sinNombre && nombreActual && igual(nombreActual, campos.nombreCorto)) {
        throw new EntradaInvalida({ nombreCorto: "Usa un nombre distinto para cada sucursal" });
      }
      const id = sucursalId ?? nuevoId();
      try {
        if (sinNombre && nombreActual) await repo.nombrarSucursal(sinNombre.id, nombreActual);
        if (actual) await repo.actualizarSucursal(id, campos);
        else await repo.crearSucursal(id, e.empresa.id, campos);
      } catch (error) {
        if (error instanceof VerificacionRechazada && error.pista === "repetido") {
          throw new EntradaInvalida({ nombreCorto: "Ya tienes una sucursal con ese nombre" });
        }
        throw error;
      }
      return id;
    },

    /** Las sucursales donde trabaja quien pide, con cualquier rol (RLS decide cuáles). */
    async misSucursales(usuarioId: string): Promise<Sucursal[]> {
      const empresa = await empresas.obtenerMia(usuarioId);
      if (!empresa) throw new SinEmpresa();
      return repo.sucursales(empresa.id);
    },

    /** La constancia que subió el dueño. La ruta sale de la base, nunca del navegador. */
    async constancia(usuarioId: string) {
      const { rfc } = await expediente(usuarioId);
      if (!rfc?.constanciaRuta) throw new NoEncontrado();
      const archivo = await documentos.leer("constancias-fiscales", rfc.constanciaRuta);
      if (!archivo) throw new NoEncontrado();
      return archivo;
    },
  };
}

export type ServicioVerificacion = ReturnType<typeof crearServicioVerificacion>;
