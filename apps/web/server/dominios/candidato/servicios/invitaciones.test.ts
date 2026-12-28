import { describe, expect, it, vi } from "vitest";
import { NoEncontrado } from "../../../nucleo";
import type { DatosDeLaInvitacion } from "../tipos";
import { crearServicioInvitaciones } from "./invitaciones";

const datos = (cambios: Partial<DatosDeLaInvitacion> = {}): DatosDeLaInvitacion => ({
  id: "i1",
  vacanteId: "v1",
  titulo: "Enfermera general",
  nombreComercial: "Hospital Jardín",
  nombreCorto: "Neza",
  nombrePropio: null,
  tieneLogo: false,
  venceEn: "2027-01-09T18:00:00Z",
  ...cambios,
});

const servicio = (lista: DatosDeLaInvitacion[], rechaza = true) =>
  crearServicioInvitaciones({
    repo: { vigentes: async () => lista, rechazar: vi.fn(async () => rechaza) },
  });

describe("invitaciones a postularse (RF-116)", () => {
  it("nombra a la empresa con su sucursal, como en la vacante", async () => {
    const [i] = await servicio([datos()]).vigentes();
    expect(i).toEqual({
      id: "i1",
      vacanteId: "v1",
      titulo: "Enfermera general",
      empresaNombre: "Hospital Jardín Neza",
      marca: "Hospital Jardín",
      tieneLogo: false,
      venceEn: "2027-01-09T18:00:00Z",
    });
  });

  it("encuentra la de una vacante, y null si no la invitaron a esa", async () => {
    const s = servicio([datos(), datos({ id: "i2", vacanteId: "v2" })]);
    expect((await s.deVacante("v2"))?.id).toBe("i2");
    expect(await s.deVacante("v3")).toBeNull();
  });

  it("rechazar una ajena o ya contestada da 404", async () => {
    await expect(servicio([], true).rechazar("i1")).resolves.toBeUndefined();
    await expect(servicio([], false).rechazar("i1")).rejects.toBeInstanceOf(NoEncontrado);
  });
});
