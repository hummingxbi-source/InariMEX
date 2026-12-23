import { describe, expect, it } from "vitest";
import { Prohibido } from "../../../nucleo";
import { SinEmpresa } from "../tipos";
import { CLINICA, empresaDe, LAURA, MARIO, repoEmpresaFalso } from "./apoyo-pruebas";
import { crearServicioEmpresa } from "./empresa";

const DATOS = {
  nombreComercial: "Fonda Ficticia",
  sector: "restaurantes" as const,
  descripcion: null,
  marca: null,
  sede: null,
};

describe("perfil de empresa (RF-02)", () => {
  it("la primera vez crea la empresa con un id nuevo; el contacto va aparte (D-073)", async () => {
    const { repo, llamadas } = repoEmpresaFalso();
    const s = crearServicioEmpresa({ repo, nuevoId: () => "id-nuevo" });
    expect(await s.guardarPerfil(MARIO, DATOS)).toEqual({ creada: true });
    expect(llamadas).toEqual(["crear:id-nuevo:Fonda Ficticia"]);
  });

  it("si ya tiene empresa, la actualiza (nunca crea otra)", async () => {
    const { repo, llamadas } = repoEmpresaFalso();
    const s = crearServicioEmpresa({ repo, nuevoId: () => "id-nuevo" });
    expect(await s.guardarPerfil(LAURA, DATOS)).toEqual({ creada: false });
    expect(llamadas).toEqual([`actualizar:${CLINICA}:Fonda Ficticia`]);
  });

  it("al editar sin descripción conserva la que había", async () => {
    const vistas: (string | null)[] = [];
    const { repo } = repoEmpresaFalso({
      [LAURA]: { ...empresaDe(), descripcion: "Clínica con urgencias." },
    });
    repo.actualizar = async (_id, datos) => {
      vistas.push(datos.descripcion);
    };
    await crearServicioEmpresa({ repo }).guardarPerfil(LAURA, DATOS);
    expect(vistas).toEqual(["Clínica con urgencias."]);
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
