/**
 * Avisa que se abrió el detalle de una vacante (D-136). En segundo plano y sin esperar respuesta: si
 * falla o no hay internet, el candidato no se entera y la vacante se lee igual.
 */
export function anotarVista(vacanteId: string): void {
  fetch(`/candidato/vacantes/${vacanteId}/vista`, { method: "POST", keepalive: true }).catch(
    () => {},
  );
}
