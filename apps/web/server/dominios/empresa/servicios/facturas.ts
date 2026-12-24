import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RechazoUsoCfdi, RepositorioFacturas } from "../repositorios/facturas";
import type { DatosFactura, SolicitudFactura } from "../tipos";

/**
 * Facturas del lado de la empresa (EMPRESA-CIERRE 5.3). El permiso (solo el dueño) y la creación de
 * la solicitud (al pagar, C) los cuida la base; aquí se traducen los rechazos a un mensaje claro.
 */
export type DependenciasFacturas = { repo: RepositorioFacturas };

const USO: Record<RechazoUsoCfdi, string> = {
  sin_permiso: "Solo el dueño de la cuenta puede elegir el uso de CFDI.",
  uso_invalido: "Ese uso de CFDI no está en la lista.",
  sin_rfc: "Primero necesitamos verificar el RFC de tu empresa.",
};

/** El total con IVA, en pesos, para mostrarlo. Los montos salen del pago, nunca del navegador. */
export function totalConIva(f: Pick<SolicitudFactura, "subtotalCentavos" | "ivaCentavos">): number {
  return (f.subtotalCentavos + f.ivaCentavos) / 100;
}

export function crearServicioFacturas({ repo }: DependenciasFacturas) {
  return {
    listar(): Promise<SolicitudFactura[]> {
      return repo.listar();
    },

    datos(): Promise<DatosFactura | null> {
      return repo.datos();
    },

    async elegirUso(rfcId: string, uso: string): Promise<void> {
      const r = await repo.fijarUso(rfcId, uso);
      if (!r.ok) throw new EntradaInvalida({ formulario: USO[r.motivo] });
    },

    /** Bytes del PDF o el XML de una factura. "No encontrada" si no la puedes ver o aún no está. */
    async archivo(
      id: string,
      tipo: "pdf" | "xml",
    ): Promise<{ bytes: ArrayBuffer; tipoMime: string }> {
      const archivo = await repo.archivo(id, tipo);
      if (!archivo) throw new NoEncontrado();
      return archivo;
    },
  };
}

export type ServicioFacturas = ReturnType<typeof crearServicioFacturas>;
