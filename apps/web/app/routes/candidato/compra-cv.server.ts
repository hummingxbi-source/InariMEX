import { z } from "zod";
import { type CompraDeCv, momentoDeCompra } from "../../../server/dominios/candidato";
import { EntradaInvalida, NoEncontrado } from "../../../server/nucleo";
import type { CompraParaTi } from "../../features/cv/descarga-textos";

// Lo que comparten las pantallas de la compra del CV (RF-13, D-186).

export const compraParaTi = (c: CompraDeCv): CompraParaTi => ({
  id: c.id,
  momento: momentoDeCompra(c),
  diseno: c.diseno,
  centavos: c.montoCentavos,
  creadaEn: c.creadaEn,
  pagadaEn: c.pagadaEn,
  vigenteHasta: c.vigenteHasta,
});

/** El id de la dirección. Uno mal escrito contesta igual que uno que no existe. */
export function idDeCompra(params: { id?: string }): string {
  const id = z.uuid().safeParse(params.id);
  if (!id.success) throw new NoEncontrado();
  return id.data;
}

/** El precio que vio la persona. Solo sirve para avisarle si cambió: lo que se cobra sale de la base. */
export function precioVisto(formulario: FormData): number {
  const centavos = z.coerce.number().int().min(0).safeParse(formulario.get("centavos"));
  if (!centavos.success || formulario.get("centavos") === "") throw new EntradaInvalida();
  return centavos.data;
}
