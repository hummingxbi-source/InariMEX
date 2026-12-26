import { describe, expect, it } from "vitest";
import { aEmpresaDeVacante } from "./empresa-de-vacante";

const HOSPITAL = {
  nombreComercial: "Hospital Ficticio Jardín",
  nombreCorto: "Neza",
  nombrePropio: null,
  domicilio: "Avenida Ficticia 11",
  verificada: true,
  domicilioVerificado: true,
};

describe("la empresa de una vacante (D-135)", () => {
  it("con sucursales: nombre armado y aviso de la cuenta general", () => {
    expect(aEmpresaDeVacante(HOSPITAL)).toEqual({
      nombre: "Hospital Ficticio Jardín Neza",
      domicilio: "Avenida Ficticia 11",
      verificada: true,
      domicilioVerificado: true,
      cuentaGeneral: "Hospital Ficticio Jardín",
    });
  });

  it("con un solo local no se habla de cuenta general", () => {
    const e = aEmpresaDeVacante({ ...HOSPITAL, nombreCorto: null });
    expect(e.nombre).toBe("Hospital Ficticio Jardín");
    expect(e.cuentaGeneral).toBeNull();
  });

  it("si la sucursal tiene nombre propio, ese es el que se ve", () => {
    const e = aEmpresaDeVacante({ ...HOSPITAL, nombrePropio: "La Terraza Ficticia" });
    expect(e.nombre).toBe("La Terraza Ficticia");
    expect(e.cuentaGeneral).toBe("Hospital Ficticio Jardín");
  });

  it("sin domicilio no se dice que se revisó", () => {
    expect(aEmpresaDeVacante({ ...HOSPITAL, domicilio: null }).domicilioVerificado).toBe(false);
  });
});
