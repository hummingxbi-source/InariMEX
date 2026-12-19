import { describe, expect, it } from "vitest";
import { SinEmpresa } from "../tipos";
import { CLINICA, LAURA, MARIO, repoEmpresaFalso } from "./apoyo-pruebas";
import { crearServicioEmpresa } from "./empresa";

const DATOS = {
  nombreComercial: "Fonda Ficticia",
  tipo: "pyme" as const,
  sector: "restaurantes" as const,
  municipio: "Toluca",
  descripcion: null,
  puesto: "Dueña",
  celular: "5500000103",
};

describe("perfil de empresa (RF-02)", () => {
  it("la primera vez crea la empresa con un id nuevo y guarda el contacto", async () => {
    const { repo, llamadas } = repoEmpresaFalso();
    const s = crearServicioEmpresa({ repo, nuevoId: () => "id-nuevo" });
    expect(await s.guardarPerfil(MARIO, DATOS)).toEqual({ creada: true });
    expect(llamadas).toEqual(["crear:id-nuevo:Fonda Ficticia", `contacto:${MARIO}:5500000103`]);
  });

  it("si ya tiene empresa, la actualiza (nunca crea otra)", async () => {
    const { repo, llamadas } = repoEmpresaFalso();
    const s = crearServicioEmpresa({ repo, nuevoId: () => "id-nuevo" });
    expect(await s.guardarPerfil(LAURA, DATOS)).toEqual({ creada: false });
    expect(llamadas[0]).toBe(`actualizar:${CLINICA}:Fonda Ficticia`);
  });

  it("exigirMia manda al primer ingreso si aún no hay empresa", async () => {
    const { repo } = repoEmpresaFalso();
    const s = crearServicioEmpresa({ repo });
    await expect(s.exigirMia(MARIO)).rejects.toBeInstanceOf(SinEmpresa);
    expect((await s.exigirMia(LAURA)).id).toBe(CLINICA);
  });
});
