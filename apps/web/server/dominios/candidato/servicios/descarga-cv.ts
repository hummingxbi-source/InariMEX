import type { DatosPlantilla } from "@inarimex/cv-plantillas";
import { ErrorDeApp, huella, NoEncontrado } from "../../../nucleo";
import type {
  RechazoDeCompra,
  RepositorioComprasCv,
  ResultadoDePrueba,
  VersionDeCv,
} from "../repositorios/compras-cv";
import type { RepositorioFoto } from "../repositorios/foto";
import type { CompraDeCv, Cv } from "../tipos";
import { calcularProgreso } from "./cv";
import type { GeneradorPdf, Pagos } from "./pago-y-pdf-tipos";
import { aDatosPlantilla } from "./plantilla";

/**
 * RF-13 y RN-02 · Pagar y descargar el CV en PDF. Se compra la versión de hoy: contenido, diseño y foto.
 * Un pago solo cuenta cuando la pasarela lo confirma en la base; aquí nunca se da por hecho.
 */

/** Qué puede hacer hoy con el CV que tiene en pantalla. */
export type EstadoDeDescarga =
  /** Este ambiente todavía no cobra: la app dice "muy pronto". */
  | { tipo: "apagada" }
  | { tipo: "por_pagar"; centavos: number; dias: number }
  | { tipo: "en_proceso"; compraId: string }
  | { tipo: "lista"; compraId: string; hasta: string };

export type MomentoDeCompra = "en_proceso" | "lista" | "vencida" | "rechazada";

export type ResultadoComprar =
  | { tipo: "lista"; compraId: string }
  | { tipo: "a_pagar"; url: string }
  | { tipo: "apagada" }
  | { tipo: "cv_incompleto" }
  | { tipo: Exclude<RechazoDeCompra, "sin_permiso"> };

export class DescargaNoDisponible extends ErrorDeApp {
  constructor() {
    super(
      503,
      "descarga_no_disponible",
      "Por ahora no podemos preparar tu PDF. Intenta más tarde.",
    );
  }
}

type Dependencias = {
  repo: RepositorioComprasCv;
  foto: Pick<RepositorioFoto, "leer">;
  pagos: Pagos | null;
  pdf: GeneradorPdf | null;
  /** Falso en staging y producción: ahí no hay pagos de prueba. */
  hayPagosDePrueba: boolean;
};

export const rutaDeCompra = (id: string) => `/candidato/cv/compras/${id}`;

export function momentoDeCompra(compra: CompraDeCv, ahora = Date.now()): MomentoDeCompra {
  if (compra.estado === "pendiente") return "en_proceso";
  if (compra.estado === "rechazada") return "rechazada";
  return Date.parse(compra.vigenteHasta ?? "") > ahora ? "lista" : "vencida";
}

function aDataUri(bytes: Uint8Array, tipoMime: string): string {
  let binario = "";
  // De a pedazos: con todos los bytes de una foto a la vez, la llamada se pasa de argumentos.
  for (let i = 0; i < bytes.length; i += 8192) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  const tipo = tipoMime === "image/jpeg" ? "image/jpeg" : "image/webp";
  return `data:${tipo};base64,${btoa(binario)}`;
}

export function crearServicioDescargaCv({
  repo,
  foto,
  pagos,
  pdf,
  hayPagosDePrueba,
}: Dependencias) {
  const prendida = pagos !== null && pdf !== null;

  /** La versión que tiene hoy en pantalla. */
  async function versionDeHoy(cv: Cv): Promise<VersionDeCv> {
    const { fotoUrl: _, ...contenido } = aDatosPlantilla(cv);
    const archivo = cv.fotoRuta ? await foto.leer(cv.fotoRuta) : null;
    const suFoto = archivo ? aDataUri(new Uint8Array(archivo.bytes), archivo.tipoMime) : null;
    return {
      diseno: cv.diseno,
      contenido,
      foto: suFoto,
      huella: await huella(JSON.stringify([cv.diseno, contenido, suFoto])),
    };
  }

  async function abrirCobro(compra: CompraDeCv): Promise<{ url: string }> {
    if (!pagos) throw new DescargaNoDisponible();
    return pagos.crearCheckout({
      compraId: compra.id,
      concepto: "CV en PDF",
      montoCentavos: compra.montoCentavos,
      regreso: rutaDeCompra(compra.id),
    });
  }

  const leer = async (compraId: string): Promise<CompraDeCv> => {
    const compra = await repo.leer(compraId);
    if (!compra) throw new NoEncontrado();
    return compra;
  };

  return {
    /** Para Mi CV. La foto solo se vuelve a leer si hay una compra con la que comparar. */
    async estado(cv: Cv): Promise<EstadoDeDescarga> {
      const vivas = (await repo.listar()).filter((c) =>
        ["lista", "en_proceso"].includes(momentoDeCompra(c)),
      );
      if (vivas.length > 0) {
        const hoy = (await versionDeHoy(cv)).huella;
        const deHoy = vivas.filter((c) => c.huella === hoy);
        const lista = deHoy.find((c) => momentoDeCompra(c) === "lista");
        if (lista?.vigenteHasta) {
          return { tipo: "lista", compraId: lista.id, hasta: lista.vigenteHasta };
        }
        const pendiente = deHoy[0];
        if (pendiente) return { tipo: "en_proceso", compraId: pendiente.id };
      }
      const precio = prendida ? await repo.precio() : null;
      return precio ? { tipo: "por_pagar", ...precio } : { tipo: "apagada" };
    },

    /** Abre la compra de la versión de hoy. `centavos` es el precio que vio: si cambió, se le avisa. */
    async comprar(cv: Cv, centavos: number): Promise<ResultadoComprar> {
      if (!prendida) return { tipo: "apagada" };
      if (!calcularProgreso(cv).completo) return { tipo: "cv_incompleto" };
      const r = await repo.comprar(await versionDeHoy(cv), centavos);
      if (!r.ok) {
        if (r.motivo === "sin_permiso") throw new NoEncontrado();
        return { tipo: r.motivo };
      }
      const compra = await leer(r.id);
      if (compra.estado === "pagada") return { tipo: "lista", compraId: compra.id };
      return { tipo: "a_pagar", ...(await abrirCobro(compra)) };
    },

    /** Regresar a pagar una que quedó en proceso. Si ya no lo está, a su página. */
    async seguirPagando(compraId: string): Promise<{ url: string }> {
      const compra = await leer(compraId);
      return compra.estado === "pendiente" ? abrirCobro(compra) : { url: rutaDeCompra(compra.id) };
    },

    compras: () => repo.listar(),
    compra: leer,

    /** El archivo, solo con el pago confirmado y dentro del plazo. Sale de lo que compró, no del CV de hoy. */
    async archivo(compraId: string): Promise<{ bytes: Uint8Array; nombre: string }> {
      if (momentoDeCompra(await leer(compraId)) !== "lista") throw new NoEncontrado();
      const version = await repo.version(compraId);
      if (!version) throw new NoEncontrado();
      if (!pdf) throw new DescargaNoDisponible();
      // Aquí y no arriba: trae React para el servidor, y así no le pesa a ninguna pantalla (RNF-11).
      const { archivoDelCv, documentoDelCv, tituloDelCv } = await import("./documento-cv");
      const datos: DatosPlantilla = { ...version.contenido, fotoUrl: version.foto };
      const bytes = await pdf.generar({
        html: documentoDelCv(datos, version.diseno),
        titulo: tituloDelCv(datos.nombre),
        autor: datos.nombre,
      });
      return { bytes, nombre: archivoDelCv(datos.nombre) };
    },

    /** Solo en local: la compra que se va a pagar de mentira. */
    async pagoDePrueba(compraId: string): Promise<CompraDeCv> {
      if (!hayPagosDePrueba) throw new NoEncontrado();
      return leer(compraId);
    },

    async simularPago(compraId: string, resultado: ResultadoDePrueba): Promise<void> {
      if (!hayPagosDePrueba) throw new NoEncontrado();
      await repo.simularPago(compraId, resultado);
    },
  };
}

export type ServicioDescargaCv = ReturnType<typeof crearServicioDescargaCv>;
