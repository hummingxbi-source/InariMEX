import type { DatosDomicilio, DatosFiscales, DatosLocal } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado, Prohibido } from "../../../nucleo";
import type { RepositorioConstancias, TipoConstancia } from "../repositorios/constancias";
import type { RepositorioEmpresa } from "../repositorios/empresa";
import { type RepositorioVerificacion, VerificacionRechazada } from "../repositorios/verificacion";
import { type Local, type MiEmpresa, type RfcDeEmpresa, SinEmpresa } from "../tipos";

/**
 * Registro y verificación de la empresa (RF-95, RF-110). Solo el dueño de la cuenta captura, sube y
 * envía; su empresa sale de la sesión. La base repite cada regla (RLS y enviar_a_verificacion).
 */
export const TAMANO_MAXIMO_CONSTANCIA = 10 * 1024 * 1024;

/** Igual que el valor inicial de `verificacion.dias_para_reintentar`. Quien decide es la base. */
const DIAS_PARA_REINTENTAR = 30;
const UN_DIA = 24 * 60 * 60 * 1000;

export type Expediente = {
  empresa: MiEmpresa;
  rfc: RfcDeEmpresa | null;
  locales: Local[];
  /** Contrata para varios locales: cada uno lleva nombre corto. */
  varios: boolean;
  /** Lo que dijo InariMex si pidió una corrección o rechazó. */
  motivo: string | null;
  /** Rechazada: desde cuándo puede volver a solicitar. Null si ya puede. */
  puedeReintentarEl: string | null;
  /** Los datos fiscales y el domicilio se pueden cambiar hoy. */
  editable: boolean;
};

/** Identifica el formato por sus primeros bytes, no por lo que diga el navegador. */
export function tipoDeConstancia(bytes: Uint8Array): TipoConstancia | null {
  const ascii = (inicio: number, fin: number) =>
    String.fromCharCode(...bytes.subarray(inicio, fin));
  if (ascii(0, 5) === "%PDF-") return "application/pdf";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

const conDomicilio = (l: Local) => Boolean(l.domicilio && l.municipio && l.cp);

export function crearServicioVerificacion(deps: {
  empresas: Pick<RepositorioEmpresa, "obtenerMia">;
  repo: RepositorioVerificacion;
  constancias: RepositorioConstancias;
  nuevoId?: () => string;
  ahora?: () => Date;
}) {
  const { empresas, repo, constancias } = deps;
  const nuevoId = deps.nuevoId ?? (() => crypto.randomUUID());
  const ahora = deps.ahora ?? (() => new Date());

  async function expediente(usuarioId: string): Promise<Expediente> {
    const empresa = await empresas.obtenerMia(usuarioId);
    if (!empresa) throw new SinEmpresa();
    if (empresa.rol !== "dueno") throw new Prohibido();
    const [rfc, locales, resolucion] = await Promise.all([
      repo.rfcVigente(empresa.id),
      repo.locales(empresa.id),
      repo.ultimaResolucion(empresa.id),
    ]);

    const estado = empresa.estadoVerificacion;
    let puedeReintentarEl: string | null = null;
    if (estado === "rechazada" && resolucion) {
      const desde = new Date(resolucion.fecha).getTime() + DIAS_PARA_REINTENTAR * UN_DIA;
      if (desde > ahora().getTime()) puedeReintentarEl = new Date(desde).toISOString();
    }
    return {
      empresa,
      rfc,
      locales,
      varios: locales.length > 1 || locales.some((l) => l.nombreCorto !== null),
      motivo:
        estado === "correccion_pedida" || estado === "rechazada"
          ? (resolucion?.nota ?? null)
          : null,
      puedeReintentarEl,
      editable:
        estado === "sin_datos" ||
        estado === "correccion_pedida" ||
        (estado === "rechazada" && puedeReintentarEl === null),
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

  async function guardarFiscales(e: Expediente, datos: DatosFiscales): Promise<string> {
    const id = e.rfc?.id ?? nuevoId();
    try {
      if (e.rfc) await repo.actualizarRfc(id, datos);
      else await repo.crearRfc(id, e.empresa.id, datos);
    } catch (error) {
      if (error instanceof VerificacionRechazada && error.pista === "repetido") {
        throw new EntradaInvalida({
          rfc: "Este RFC ya está registrado en InariMex. Pide a quien administra la cuenta que te invite.",
        });
      }
      throw error;
    }
    return id;
  }

  async function guardarConstancia(e: Expediente, rfcId: string, bytes: Uint8Array) {
    const tipo = revisarConstancia(bytes);
    const ruta = `${e.empresa.id}/${rfcId}`;
    await constancias.guardar(ruta, bytes, tipo);
    await repo.ponerConstancia(rfcId, ruta);
  }

  function revisarConstancia(bytes: Uint8Array): TipoConstancia {
    if (bytes.length > TAMANO_MAXIMO_CONSTANCIA) {
      throw new EntradaInvalida({
        constancia: "El archivo pesa más de 10 MB. Sube uno más ligero.",
      });
    }
    const tipo = tipoDeConstancia(bytes);
    if (!tipo) {
      throw new EntradaInvalida({ constancia: "Sube la constancia en PDF, o una foto JPG o PNG." });
    }
    return tipo;
  }

  /** Guarda lo capturado. Lo que venga null no se toca. Revisa el archivo antes de escribir nada. */
  async function guardar(
    usuarioId: string,
    captura: {
      fiscales: DatosFiscales | null;
      domicilio: DatosDomicilio | null;
      constancia: Uint8Array | null;
    },
  ): Promise<Expediente> {
    const e = await exigirEditable(usuarioId);
    if (captura.constancia) revisarConstancia(captura.constancia);
    if (captura.constancia && !captura.fiscales && !e.rfc) {
      throw new EntradaInvalida({ rfc: "Escribe primero el RFC de la constancia" });
    }

    let rfcId = e.rfc?.id ?? null;
    if (captura.fiscales) rfcId = await guardarFiscales(e, captura.fiscales);
    if (captura.constancia && rfcId) await guardarConstancia(e, rfcId, captura.constancia);
    // Con varios locales, cada domicilio se captura en su propia pantalla.
    const unico = e.varios ? undefined : e.locales[0];
    if (captura.domicilio && unico) await repo.actualizarLocal(unico.id, captura.domicilio);
    return e;
  }

  return {
    expediente,
    guardar,

    /** Guarda y manda a revisión. Todo tiene que estar completo. */
    async enviar(
      usuarioId: string,
      captura: {
        fiscales: DatosFiscales;
        domicilio: DatosDomicilio | null;
        constancia: Uint8Array | null;
      },
    ): Promise<void> {
      const antes = await exigirEditable(usuarioId);
      if (!captura.constancia && !antes.rfc?.constanciaRuta) {
        throw new EntradaInvalida({ constancia: "Sube tu Constancia de Situación Fiscal" });
      }
      const falta = antes.varios
        ? antes.locales.some((l) => !conDomicilio(l) || l.nombreCorto === null)
        : !captura.domicilio && !antes.locales.every(conDomicilio);
      if (falta) {
        throw new EntradaInvalida({ locales: "Completa el nombre y el domicilio de cada local" });
      }
      await guardar(usuarioId, captura);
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
    },

    /** Crea un local o cambia uno que todavía no está verificado. Devuelve su id. */
    async guardarLocal(
      usuarioId: string,
      localId: string | null,
      datos: DatosLocal,
    ): Promise<string> {
      const e = await expediente(usuarioId);
      const actual = localId ? e.locales.find((l) => l.id === localId) : undefined;
      if (localId && !actual) throw new NoEncontrado();
      // Una empresa verificada puede abrir otro local; se revisa solo ese domicilio.
      const puede =
        e.editable || (e.empresa.verificada && actual?.estadoVerificacion !== "verificada");
      if (!puede) {
        throw new EntradaInvalida({ formulario: "Este local ya no se puede cambiar por ahora." });
      }
      const id = localId ?? nuevoId();
      try {
        if (actual) await repo.actualizarLocal(id, datos);
        else await repo.crearLocal(id, e.empresa.id, datos);
      } catch (error) {
        if (error instanceof VerificacionRechazada && error.pista === "repetido") {
          throw new EntradaInvalida({ nombreCorto: "Ya tienes un local con ese nombre" });
        }
        throw error;
      }
      return id;
    },

    /** La constancia que subió el dueño. La ruta sale de la base, nunca del navegador. */
    async constancia(usuarioId: string) {
      const { rfc } = await expediente(usuarioId);
      if (!rfc?.constanciaRuta) throw new NoEncontrado();
      const archivo = await constancias.leer(rfc.constanciaRuta);
      if (!archivo) throw new NoEncontrado();
      return archivo;
    },
  };
}

export type ServicioVerificacion = ReturnType<typeof crearServicioVerificacion>;
