import type { DatosDomicilio, DatosFiscales, DatosSucursal } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado, Prohibido } from "../../../nucleo";
import type {
  DocumentoGuardado,
  RepositorioDocumentos,
  TipoDocumento,
} from "../repositorios/documentos";
import type { RepositorioEmpresa } from "../repositorios/empresa";
import type { Geocodificador, Punto } from "../repositorios/geocodificador";
import type { LectorPdf } from "../repositorios/lector-pdf";
import { type RepositorioVerificacion, VerificacionRechazada } from "../repositorios/verificacion";
import { type MiEmpresa, type RfcDeEmpresa, SinEmpresa, type Sucursal } from "../tipos";
import { constanciaLegible, type DatosDeConstancia, datosDeConstancia } from "./constancia";

/**
 * Registro y verificación de la empresa (RF-95, RF-96, RF-110). Solo el dueño de la cuenta captura,
 * sube y envía; su empresa sale de la sesión. La base repite cada regla (RLS, Storage y
 * enviar_a_verificacion).
 */
export const TAMANO_MAXIMO_DOCUMENTO = 10 * 1024 * 1024;

/** Igual que el valor inicial de `verificacion.dias_para_reintentar`. Quien decide es la base. */
const DIAS_PARA_REINTENTAR = 30;
const UN_DIA = 24 * 60 * 60 * 1000;

/**
 * Lo que falta para poder enviar, en el orden de las etapas del registro (D-073): primero dónde
 * contrata, luego la verificación (constancia, contacto de quien registra e INE si hace falta).
 */
export type Pendiente = "domicilio" | "fiscales" | "contacto" | "identificacion";

export type Expediente = {
  empresa: MiEmpresa;
  rfc: RfcDeEmpresa | null;
  sucursales: Sucursal[];
  /** Contrata para varias sucursales: cada una lleva nombre corto. */
  varias: boolean;
  /** Se registró con un correo genérico (Gmail…): hay que pedirle identificación. */
  pideIdentificacion: boolean;
  /** Lo que ya está guardado, o null. */
  constancia: DocumentoGuardado | null;
  identificacion: { frente: DocumentoGuardado | null; reverso: DocumentoGuardado | null };
  faltan: Pendiente[];
  /** Lo que dijo InariMex si pidió una corrección o rechazó. */
  motivo: string | null;
  /** Rechazada: desde cuándo puede volver a solicitar. Null si ya puede. */
  puedeReintentarEl: string | null;
  /** Cuándo la envió a revisión. */
  enviadaEl: string | null;
  /** Los datos de verificación se pueden cambiar hoy. */
  editable: boolean;
};

/** Documentos que sube el dueño (RF-95, RF-96). */
export type DocumentoDeVerificacion = "constancia" | "frente" | "reverso";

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
  /** Saca el texto de la constancia en PDF (D-075). Sin él, no se lee. */
  leerPdf?: LectorPdf;
  /** Busca el domicilio en el mapa (D-074). Sin él, el mapa no se centra solo. */
  geocodificar?: Geocodificador;
  nuevoId?: () => string;
  ahora?: () => Date;
}) {
  const { empresas, repo, documentos } = deps;
  const leerPdf = deps.leerPdf ?? (async () => null);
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

    const [constancias, identificaciones] = await Promise.all([
      documentos.listar("constancias-fiscales", empresa.id),
      pideIdentificacion && editable ? documentos.listar("identificaciones", empresa.id) : [],
    ]);
    const lado = (nombre: string) => identificaciones.find((d) => d.nombre === nombre) ?? null;
    const identificacion = { frente: lado("frente"), reverso: lado("reverso") };
    // Sin RFC guardado puede haber una constancia ya subida: su nombre será el id del RFC. Las de un
    // RFC rechazado no cuentan.
    let constancia = rfc?.constanciaRuta
      ? (constancias.find((d) => d.nombre === rfc.id) ?? null)
      : null;
    if (!rfc && editable && constancias.length > 0) {
      const usados = new Set(await repo.idsDeRfc(empresa.id));
      constancia = constancias.find((d) => !usados.has(d.nombre)) ?? null;
    }
    const varias = sucursales.length > 1 || sucursales.some((s) => s.nombreCorto !== null);

    const faltan: Pendiente[] = [];
    if (!sucursales.every((s) => conDomicilio(s) && (!varias || s.nombreCorto !== null))) {
      faltan.push("domicilio");
    }
    if (!rfc?.constanciaRuta) faltan.push("fiscales");
    if (!empresa.puesto || !empresa.celular) faltan.push("contacto");
    if (pideIdentificacion && !(identificacion.frente && identificacion.reverso)) {
      faltan.push("identificacion");
    }

    return {
      empresa,
      rfc,
      sucursales,
      varias,
      pideIdentificacion,
      constancia,
      identificacion,
      faltan,
      enviadaEl: resolucion?.resultado === "enviada" ? resolucion.fecha : null,
      motivo:
        estado === "correccion_pedida" || estado === "rechazada"
          ? (resolucion?.nota ?? null)
          : null,
      puedeReintentarEl,
      editable,
    };
  }

  /** Lo que dice la constancia en PDF, o null si no hay, es foto o no se puede leer (D-075). */
  async function leerDatos(bytes: Uint8Array): Promise<DatosDeConstancia | null> {
    if (tipoDeDocumento(bytes) !== "application/pdf") return null;
    const texto = await leerPdf(bytes);
    if (!texto) return null;
    const datos = datosDeConstancia(texto);
    return constanciaLegible(datos) ? datos : null;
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
     * Guarda un documento en cuanto se elige. La ruta la pone el servidor. Si es la constancia en
     * PDF y se puede leer, regresa sus datos para llenar el formulario (D-075).
     */
    async subirDocumento(
      usuarioId: string,
      documento: DocumentoDeVerificacion,
      bytes: Uint8Array,
    ): Promise<{ datos: Pick<DatosDeConstancia, "rfc" | "razonSocial" | "cpFiscal"> | null }> {
      const e = await exigirEditable(usuarioId);
      const tipo = revisarDocumento(documento, bytes);
      if (documento !== "constancia") {
        await documentos.guardar("identificaciones", `${e.empresa.id}/${documento}`, bytes, tipo);
        return { datos: null };
      }
      const id = e.rfc?.id ?? e.constancia?.nombre ?? nuevoId();
      const ruta = `${e.empresa.id}/${id}`;
      await documentos.guardar("constancias-fiscales", ruta, bytes, tipo);
      if (e.rfc) await repo.ponerConstancia(id, ruta);
      const leidos = await leerDatos(bytes);
      // Al navegador solo va lo que llena el formulario: ni estatus ni folio.
      return {
        datos: leidos && {
          rfc: leidos.rfc,
          razonSocial: leidos.razonSocial,
          cpFiscal: leidos.cpFiscal,
        },
      };
    },

    async quitarDocumento(usuarioId: string, documento: DocumentoDeVerificacion): Promise<void> {
      const e = await exigirEditable(usuarioId);
      if (documento !== "constancia") {
        await documentos.quitar("identificaciones", [`${e.empresa.id}/${documento}`]);
        return;
      }
      const id = e.rfc?.id ?? e.constancia?.nombre;
      if (!id) return;
      if (e.rfc) await repo.ponerConstancia(id, null);
      await documentos.quitar("constancias-fiscales", [`${e.empresa.id}/${id}`]);
    },

    /**
     * Datos fiscales. Con `parcial` guarda lo que haya ("Guardar y salir"); sin él, la constancia ya
     * tiene que estar subida.
     */
    async guardarFiscales(
      usuarioId: string,
      captura: { fiscales: DatosFiscales | null; parcial: boolean },
    ): Promise<void> {
      const e = await exigirEditable(usuarioId);
      if (!captura.parcial && !e.constancia) {
        throw new EntradaInvalida({ constancia: "Sube tu Constancia de Situación Fiscal" });
      }
      if (!captura.fiscales) return;
      // Lo que escribe tiene que coincidir con su propia constancia, si se puede leer (D-075).
      if (!captura.parcial && e.constancia) {
        const archivo = await documentos.leer(
          "constancias-fiscales",
          `${e.empresa.id}/${e.constancia.nombre}`,
        );
        const leidos = archivo ? await leerDatos(new Uint8Array(archivo.bytes)) : null;
        if (leidos?.rfc && leidos.rfc !== captura.fiscales.rfc) {
          throw new EntradaInvalida({
            rfc: `Tu constancia dice ${leidos.rfc}. Escribe el mismo RFC o sube la constancia correcta.`,
          });
        }
        if (leidos?.estatus && leidos.estatus !== "ACTIVO") {
          throw new EntradaInvalida({
            constancia: "Tu constancia dice que el RFC no está activo. Sube una actualizada.",
          });
        }
      }
      const id = e.rfc?.id ?? e.constancia?.nombre ?? nuevoId();
      try {
        if (e.rfc) await repo.actualizarRfc(id, captura.fiscales);
        else await repo.crearRfc(id, e.empresa.id, captura.fiscales);
      } catch (error) {
        if (error instanceof VerificacionRechazada && error.pista === "repetido") {
          throw new EntradaInvalida({ rfc: "Este RFC ya está registrado en InariMex." });
        }
        throw error;
      }
      if (!e.rfc && e.constancia) await repo.ponerConstancia(id, `${e.empresa.id}/${id}`);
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

    /**
     * Un punto en el mapa para el domicilio que escribió, para centrar el mapa (D-074). Solo el
     * dueño, que es quien captura sucursales; null si no se encuentra.
     */
    async ubicar(
      usuarioId: string,
      domicilio: Pick<DatosDomicilio, "domicilio" | "municipio" | "cp">,
    ): Promise<Punto | null> {
      const empresa = await empresas.obtenerMia(usuarioId);
      if (!empresa) throw new SinEmpresa();
      if (empresa.rol !== "dueno") throw new Prohibido();
      return deps.geocodificar ? deps.geocodificar(domicilio) : null;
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
