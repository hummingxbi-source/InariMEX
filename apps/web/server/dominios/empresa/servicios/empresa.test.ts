import { describe, expect, it } from "vitest";
import { Prohibido } from "../../../nucleo";
import { SinEmpresa } from "../tipos";
import { CLINICA, empresaDe, LAURA, MARIO, repoEmpresaFalso } from "./apoyo-pruebas";
import { crearServicioEmpresa } from "./empresa";

const DATOS = {
  nombreComercial: "Fonda Ficticia",
  tipo: "pyme" as const,
  sector: "restaurantes" as const,
  municipio: "Toluca",
  descripcion: null,
  marca: null,
  sede: null,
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

  it("solo el dueño cambia la empresa; los demás, su contacto", async () => {
    const { repo, llamadas } = repoEmpresaFalso({ [LAURA]: { ...empresaDe(), rol: "encargado" } });
    const s = crearServicioEmpresa({ repo });
    await expect(s.guardarPerfil(LAURA, DATOS)).rejects.toBeInstanceOf(Prohibido);
    await s.guardarContacto(LAURA, { puesto: "Gerente", celular: "5500000109" });
    expect(llamadas).toEqual([`contacto:${LAURA}:5500000109`]);
  });

  it("exigirMia manda al primer ingreso si aún no hay empresa", async () => {
    const { repo } = repoEmpresaFalso();
    const s = crearServicioEmpresa({ repo });
    await expect(s.exigirMia(MARIO)).rejects.toBeInstanceOf(SinEmpresa);
    expect((await s.exigirMia(LAURA)).id).toBe(CLINICA);
  });
});
