import { describe, expect, it } from "vitest";
import {
  esquemaAccionVacante,
  esquemaDatosFiscales,
  esquemaDomicilio,
  esquemaInvitar,
  esquemaPerfilEmpresa,
  esquemaSucursal,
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

describe("datos de verificación (RF-95)", () => {
  const fiscales = {
    rfc: "hfj-010101 aa1",
    razonSocial: "Hospital Ficticio SC",
    cpFiscal: "57000",
  };

  it("acepta el RFC en minúsculas, con guiones o espacios", () => {
    expect(esquemaDatosFiscales.parse(fiscales).rfc).toBe("HFJ010101AA1");
    expect(esquemaDatosFiscales.parse({ ...fiscales, rfc: "PEPJ800101AB1" }).rfc).toHaveLength(13);
  });

  it.each([
    ["", "Escribe el RFC"],
    ["HFJ0101", "El RFC tiene 12 caracteres (empresa) o 13 (persona física)"],
    ["HFJ011301AA1", "Revisa el RFC: cópialo igual que en la constancia"],
    ["XAXX010101000", "Ese es un RFC genérico. Escribe el de tu empresa"],
  ])("el RFC %s dice qué corregir", (rfc, mensaje) => {
    const r = esquemaDatosFiscales.safeParse({ ...fiscales, rfc });
    expect(r.error?.issues[0]?.message).toBe(mensaje);
  });

  it("la sucursal solo puede estar en Ciudad de México o Estado de México; el domicilio fiscal, donde sea", () => {
    const domicilio = { domicilio: "Calle Ficticia 1, Centro", municipio: "Toluca", cp: "50000" };
    expect(esquemaDomicilio.safeParse(domicilio).success).toBe(true);
    for (const cp of ["64000", "17000", "58000", "00100"]) {
      expect(errores(esquemaDomicilio.safeParse({ ...domicilio, cp }))).toEqual(["cp"]);
    }
    expect(esquemaDatosFiscales.safeParse({ ...fiscales, cpFiscal: "64000" }).success).toBe(true);
    expect(errores(esquemaSucursal.safeParse(domicilio))).toEqual(["nombreCorto"]);
  });
});

describe("equipo (RF-104)", () => {
  const id = "e4000000-0000-4000-8000-000000000011";

  it("limpia el correo, quita sucursales repetidas y al dueño no le asigna ninguna", () => {
    const r = esquemaInvitar.parse({
      correo: " Nora@Prueba.test ",
      rol: "encargado",
      sucursales: [id, id],
    });
    expect(r).toEqual({ correo: "nora@prueba.test", rol: "encargado", sucursales: [id] });
    expect(esquemaInvitar.parse({ ...r, rol: "dueno" }).sucursales).toEqual([]);
  });

  it("no acepta roles inventados ni sucursales que no son un id", () => {
    const r = esquemaInvitar.safeParse({ correo: "x", rol: "admin", sucursales: ["1"] });
    expect(errores(r)).toEqual(expect.arrayContaining(["correo", "rol", "sucursales.0"]));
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
