import { describe, expect, it } from "vitest";
import { constanciaLegible, datosDeConstancia } from "./constancia";

// Textos inventados con la forma de una Constancia de Situación Fiscal. Ningún dato es real.
const MORAL = `
CÉDULA DE IDENTIFICACIÓN FISCAL
CFP010203AB1
Registro Federal de Contribuyentes
CLINICA FICTICIA DEL VALLE
Nombre, denominación o razón social
idCIF: 21010101010
VALIDA TU INFORMACIÓN FISCAL
CONSTANCIA DE SITUACIÓN FISCAL
Lugar y Fecha de Emisión TOLUCA , MEXICO A 20 DE DICIEMBRE DE 2026
Datos de Identificación del Contribuyente:
RFC: CFP010203AB1
Denominación/Razón Social: CLINICA FICTICIA DEL VALLE
Régimen Capital: SOCIEDAD CIVIL
Nombre Comercial:
Fecha inicio de operaciones: 03 DE FEBRERO DE 2001
Estatus en el padrón: ACTIVO
Fecha de último cambio de estado: 03 DE FEBRERO DE 2001
Datos del domicilio registrado
Código Postal:50000 Tipo de Vialidad: CALLE Nombre de Vialidad: FICTICIA
`;

const FISICA = `
Datos de Identificación del Contribuyente:
RFC: PEFA800101AB1
CURP: PEFA800101MMCRRL09
Nombre (s): ALMA
Primer Apellido: PEREZ
Segundo Apellido: FICTICIA
Fecha inicio de operaciones: 01 DE ENERO DE 2020
Estatus en el padrón: ACTIVO
Datos del domicilio registrado
Código   Postal :  57000   Tipo de Vialidad: AVENIDA
`;

describe("leer la constancia de situación fiscal (D-075)", () => {
  it("saca RFC, razón social, código postal, estatus e idCIF de una persona moral", () => {
    expect(datosDeConstancia(MORAL)).toEqual({
      rfc: "CFP010203AB1",
      razonSocial: "CLINICA FICTICIA DEL VALLE",
      cpFiscal: "50000",
      estatus: "ACTIVO",
      idCif: "21010101010",
    });
  });

  it("arma el nombre de una persona física y aguanta espacios de más", () => {
    const d = datosDeConstancia(FISICA);
    expect(d.rfc).toBe("PEFA800101AB1");
    expect(d.razonSocial).toBe("ALMA PEREZ FICTICIA");
    expect(d.cpFiscal).toBe("57000");
    expect(constanciaLegible(d)).toBe(true);
  });

  it("un texto que no es constancia no inventa datos", () => {
    const d = datosDeConstancia("Recibo de luz. Total a pagar $350. Código de barras 1234");
    expect(d).toEqual({ rfc: null, razonSocial: null, cpFiscal: null, estatus: null, idCif: null });
    expect(constanciaLegible(d)).toBe(false);
  });
});
