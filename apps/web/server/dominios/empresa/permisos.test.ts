import { describe, expect, it } from "vitest";
import type { Usuario } from "../../nucleo";
import { reglasEmpresa } from "./permisos";

const de = (rol: Usuario["rol"], aal: Usuario["aal"] = "aal1"): Usuario => ({ id: "x", rol, aal });

describe("reglas de la Parte B", () => {
  it("solo una cuenta de empresa entra a su empresa", () => {
    expect(reglasEmpresa.miEmpresa.permite(de("empresa"), undefined)).toBe(true);
    expect(reglasEmpresa.miEmpresa.permite(de("candidato"), undefined)).toBe(false);
    expect(reglasEmpresa.miEmpresa.permite(de("admin", "aal2"), undefined)).toBe(false);
  });

  it("solo un candidato lee vacantes publicadas por esta vía", () => {
    expect(reglasEmpresa.verVacantesPublicadas.permite(de("candidato"), undefined)).toBe(true);
    expect(reglasEmpresa.verVacantesPublicadas.permite(de("empresa"), undefined)).toBe(false);
  });
});
