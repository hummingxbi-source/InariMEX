import { describe, expect, it } from "vitest";
import {
  esquemaAccionVacante,
  esquemaPerfilEmpresa,
  esquemaVacanteCondiciones,
  esquemaVacantePuesto,
  esquemaVacanteRequisitos,
} from "./empresa";

const errores = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  r.success ? [] : (r.error?.issues.map((i) => i.path.join(".")) ?? []);

describe("perfil de empresa (RF-02)", () => {
  const valido = {
    nombreComercial: "  Clínica Ficticia  ",
    tipo: "clinica_hospital",
    sector: "salud",
    municipio: "Metepec",
    descripcion: "",
    puesto: "Recursos humanos",
    celular: "+52 55 1234 5678",
  };

  it("limpia espacios, normaliza el celular y deja vacía la descripción como null", () => {
    const r = esquemaPerfilEmpresa.parse(valido);
    expect(r.nombreComercial).toBe("Clínica Ficticia");
    expect(r.celular).toBe("5512345678");
    expect(r.descripcion).toBeNull();
  });

  it("rechaza tipo y sector fuera del catálogo y celular corto", () => {
    const r = esquemaPerfilEmpresa.safeParse({
      ...valido,
      tipo: "corporativo",
      sector: "mineria",
      celular: "55123",
    });
    expect(errores(r)).toEqual(expect.arrayContaining(["tipo", "sector", "celular"]));
  });

  it("no acepta campos de más (como un rol o un id de empresa)", () => {
    const r = esquemaPerfilEmpresa.parse({ ...valido, rol: "admin", empresaId: "x" });
    expect(r).not.toHaveProperty("rol");
    expect(r).not.toHaveProperty("empresaId");
  });
});

describe("vacante · paso 1, puesto", () => {
  const valido = {
    titulo: "Enfermera general",
    sector: "salud",
    area: "",
    plazas: "2",
    descripcion: "Atención a pacientes en piso, toma de signos y curaciones.",
  };

  it("acepta un puesto completo y convierte las plazas a número", () => {
    const r = esquemaVacantePuesto.parse(valido);
    expect(r.plazas).toBe(2);
    expect(r.area).toBeNull();
  });

  it("pide una descripción de al menos 30 caracteres", () => {
    expect(errores(esquemaVacantePuesto.safeParse({ ...valido, descripcion: "Corta" }))).toEqual([
      "descripcion",
    ]);
  });

  it("limita las plazas entre 1 y 500", () => {
    expect(errores(esquemaVacantePuesto.safeParse({ ...valido, plazas: "0" }))).toEqual(["plazas"]);
    expect(errores(esquemaVacantePuesto.safeParse({ ...valido, plazas: "501" }))).toEqual([
      "plazas",
    ]);
  });
});

describe("vacante · paso 2, condiciones", () => {
  const valido = {
    sueldoMin: "12,000",
    sueldoMax: "$15,500",
    turno: "matutino",
    horario: "Lunes a viernes de 7 a 15",
    contrato: "planta",
    prestaciones: ["de_ley", "vales", "de_ley"],
    municipio: "Toluca",
    direccion: "",
  };

  it("quita comas y signo de pesos y deja las prestaciones sin repetir", () => {
    const r = esquemaVacanteCondiciones.parse(valido);
    expect([r.sueldoMin, r.sueldoMax]).toEqual([12000, 15500]);
    expect(r.prestaciones).toEqual(["de_ley", "vales"]);
    expect(r.mostrarDireccion).toBe(false);
  });

  it("el sueldo es obligatorio y el máximo no es menor que el mínimo", () => {
    expect(errores(esquemaVacanteCondiciones.safeParse({ ...valido, sueldoMin: "" }))).toContain(
      "sueldoMin",
    );
    expect(errores(esquemaVacanteCondiciones.safeParse({ ...valido, sueldoMax: "9,000" }))).toEqual(
      ["sueldoMax"],
    );
  });

  it("pide al menos una prestación, salvo en honorarios", () => {
    expect(errores(esquemaVacanteCondiciones.safeParse({ ...valido, prestaciones: [] }))).toEqual([
      "prestaciones",
    ]);
    expect(
      esquemaVacanteCondiciones.safeParse({
        ...valido,
        prestaciones: [],
        contrato: "honorarios",
      }).success,
    ).toBe(true);
    expect(
      errores(esquemaVacanteCondiciones.safeParse({ ...valido, contrato: "practicas" })),
    ).toEqual(["contrato"]);
  });

  it("rechaza sueldos absurdos y prestaciones que no existen", () => {
    expect(errores(esquemaVacanteCondiciones.safeParse({ ...valido, sueldoMin: "50" }))).toContain(
      "sueldoMin",
    );
    expect(
      errores(esquemaVacanteCondiciones.safeParse({ ...valido, prestaciones: ["auto_de_lujo"] })),
    ).toEqual(["prestaciones.0"]);
  });

  it("si pide mostrar la dirección, la dirección es obligatoria", () => {
    expect(
      errores(esquemaVacanteCondiciones.safeParse({ ...valido, mostrarDireccion: "on" })),
    ).toEqual(["direccion"]);
  });
});

describe("vacante · paso 3, requisitos", () => {
  it("sin escolaridad queda en null y sin video no guarda pregunta", () => {
    const r = esquemaVacanteRequisitos.parse({
      escolaridadMin: "",
      experienciaMinMeses: "0",
      habilidades: "Excel, excel, Atención al cliente",
      preguntaVideo: "¿Por qué te interesa?",
    });
    expect(r.escolaridadMin).toBeNull();
    expect(r.habilidades).toEqual(["Excel", "Atención al cliente"]);
    expect(r.pideVideo).toBe(false);
    expect(r.preguntaVideo).toBeNull();
  });

  it("si pide video, la pregunta es obligatoria", () => {
    expect(
      errores(esquemaVacanteRequisitos.safeParse({ experienciaMinMeses: "12", pideVideo: "on" })),
    ).toEqual(["preguntaVideo"]);
  });

  it("solo acepta experiencias del catálogo", () => {
    expect(errores(esquemaVacanteRequisitos.safeParse({ experienciaMinMeses: "7" }))).toEqual([
      "experienciaMinMeses",
    ]);
  });
});

describe("acciones sobre una vacante", () => {
  it("solo acepta las acciones conocidas", () => {
    expect(esquemaAccionVacante.safeParse({ accion: "publicar" }).success).toBe(true);
    expect(esquemaAccionVacante.safeParse({ accion: "aprobar" }).success).toBe(false);
  });
});
