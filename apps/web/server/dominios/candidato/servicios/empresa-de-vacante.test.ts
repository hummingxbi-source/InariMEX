import { describe, expect, it } from "vitest";
import type { DatosDelPerfil } from "../tipos";
import { aEmpresaDeVacante, aPerfilDeEmpresa } from "./empresa-de-vacante";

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

describe("el perfil de la empresa (EMPRESA-CIERRE 4.6, D-137)", () => {
  const sucursal = (id: string, nombreCorto: string | null) => ({
    id,
    nombreCorto,
    nombrePropio: null,
    domicilio: `Calle Ficticia ${id}`,
    municipio: "Metepec",
    domicilioVerificado: true,
  });
  const vacante = (id: string, sucursalId: string) => ({
    id,
    sucursalId,
    titulo: `Vacante ${id}`,
    municipio: "Metepec",
    sueldoMin: 12000,
    sueldoMax: 14000,
    turno: null,
  });
  const datos = (cambios: Partial<DatosDelPerfil> = {}): DatosDelPerfil => ({
    nombreComercial: "Hospital Ficticio Jardín",
    sector: "salud",
    descripcion: null,
    tieneLogo: false,
    verificada: true,
    sucursalId: "s2",
    sucursales: [sucursal("s1", "Metepec"), sucursal("s2", "Neza"), sucursal("s3", "Toluca")],
    vacantes: [vacante("a", "s1"), vacante("b", "s2"), vacante("c", "s2")],
    ...cambios,
  });

  it("primero la sucursal de la que venía, y solo las que tienen vacantes", () => {
    const p = aPerfilDeEmpresa(datos());
    expect(p.sucursales.map((s) => [s.nombre, s.vacantes.map((v) => v.id)])).toEqual([
      ["Hospital Ficticio Jardín Neza", ["b", "c"]],
      ["Hospital Ficticio Jardín Metepec", ["a"]],
    ]);
  });

  it("no lleva los ids de la empresa ni de sus sucursales", () => {
    expect(JSON.stringify(aPerfilDeEmpresa(datos()))).not.toMatch(/sucursalId|"s[123]"/);
  });

  it("con un solo local no se habla de sucursales", () => {
    const p = aPerfilDeEmpresa(
      datos({ sucursales: [sucursal("s1", null)], vacantes: [vacante("a", "s1")] }),
    );
    expect(p.sucursales).toHaveLength(1);
    expect(p.sucursales[0]?.nombre).toBeNull();
  });

  it("si falta revisar un domicilio, no dice que todos se revisaron", () => {
    expect(aPerfilDeEmpresa(datos()).domiciliosVerificados).toBe(true);
    const sinRevisar = { ...sucursal("s1", "Metepec"), domicilioVerificado: false };
    const p = aPerfilDeEmpresa(datos({ sucursales: [sinRevisar, sucursal("s2", "Neza")] }));
    expect(p.domiciliosVerificados).toBe(false);
  });
});
