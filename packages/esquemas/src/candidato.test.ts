import { describe, expect, it } from "vitest";
import {
  esquemaCertificacion,
  esquemaCvDatos,
  esquemaCvPuesto,
  esquemaEmpresaBuscada,
  esquemaExperiencia,
  esquemaFormacion,
  esquemaPrivacidad,
} from "./candidato";

const mensaje = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.error?.issues[0]?.message;

describe("esquemaCvDatos", () => {
  const base = {
    nombre: " Ana López ",
    celular: "55 1234 5678",
    municipio: "Metepec",
    sector: "salud",
    puestoDeseado: "Enfermera",
  };

  it("limpia el nombre y el celular", () => {
    const d = esquemaCvDatos.parse(base);
    expect(d.nombre).toBe("Ana López");
    expect(d.celular).toBe("5512345678");
  });

  it("quita la lada de país", () => {
    expect(esquemaCvDatos.parse({ ...base, celular: "+52 55 1234 5678" }).celular).toBe(
      "5512345678",
    );
  });

  it("rechaza un celular que no es de 10 dígitos", () => {
    const r = esquemaCvDatos.safeParse({ ...base, celular: "12345" });
    expect(mensaje(r)).toContain("10 dígitos");
  });

  it("código postal y colonia: opcionales, vacíos quedan en nulo (D-132)", () => {
    expect(esquemaCvDatos.parse(base)).toMatchObject({ codigoPostal: null, colonia: null });
    expect(
      esquemaCvDatos.parse({ ...base, codigoPostal: " 52140 ", colonia: " La Asunción " }),
    ).toMatchObject({ codigoPostal: "52140", colonia: "La Asunción" });
    expect(esquemaCvDatos.parse({ ...base, codigoPostal: "01000" }).codigoPostal).toBe("01000");
  });

  it.each(["5214", "521400", "5214a", "52 140"])("rechaza el código postal %s", (codigoPostal) => {
    expect(mensaje(esquemaCvDatos.safeParse({ ...base, codigoPostal }))).toContain("5 dígitos");
  });

  it("rechaza una colonia de una letra o de más de 120", () => {
    expect(esquemaCvDatos.safeParse({ ...base, colonia: "a" }).success).toBe(false);
    expect(esquemaCvDatos.safeParse({ ...base, colonia: "a".repeat(121) }).success).toBe(false);
  });

  it("rechaza un sector que no existe", () => {
    expect(esquemaCvDatos.safeParse({ ...base, sector: "minería" }).success).toBe(false);
  });
});

describe("esquemaExperiencia", () => {
  const base = { puesto: "Cocinero", empresa: "Fonda", inicio: "2021-03", fin: "2023-05" };

  it("convierte los meses a fechas", () => {
    const d = esquemaExperiencia.parse(base);
    expect(d).toMatchObject({ inicio: "2021-03-01", fin: "2023-05-01", actividades: null });
    expect(d).not.toHaveProperty("actual");
  });

  it("trabajo actual: fin nulo aunque llegue fecha", () => {
    expect(esquemaExperiencia.parse({ ...base, actual: "on" }).fin).toBeNull();
  });

  it("pide fecha de fin si no es el trabajo actual", () => {
    const r = esquemaExperiencia.safeParse({ ...base, fin: "" });
    expect(r.error?.issues[0]?.path).toEqual(["fin"]);
  });

  it("rechaza fin antes del inicio", () => {
    const r = esquemaExperiencia.safeParse({ ...base, fin: "2020-01" });
    expect(mensaje(r)).toContain("después");
  });

  it("rechaza meses inválidos", () => {
    expect(esquemaExperiencia.safeParse({ ...base, inicio: "2021-13" }).success).toBe(false);
    expect(esquemaExperiencia.safeParse({ ...base, inicio: "1900-01" }).success).toBe(false);
  });
});

describe("esquemaFormacion", () => {
  const base = { grado: "licenciatura", escuela: "UAEM", inicio: "2015", fin: "2019" };

  it("convierte años y deja vacíos en null", () => {
    expect(esquemaFormacion.parse({ ...base, cedula: "" })).toMatchObject({
      inicio: 2015,
      fin: 2019,
      cedula: null,
      carrera: null,
    });
  });

  it("valida la cédula", () => {
    expect(esquemaFormacion.safeParse({ ...base, cedula: "12ab" }).success).toBe(false);
    expect(esquemaFormacion.parse({ ...base, cedula: "1234567" }).cedula).toBe("1234567");
  });

  it("en curso: sin año de fin", () => {
    expect(esquemaFormacion.parse({ ...base, enCurso: "on" }).fin).toBeNull();
  });

  it("rechaza fin antes del inicio y años fuera de rango", () => {
    expect(esquemaFormacion.safeParse({ ...base, fin: "2010" }).success).toBe(false);
    expect(esquemaFormacion.safeParse({ ...base, inicio: "19" }).success).toBe(false);
  });
});

describe("esquemaCertificacion", () => {
  it("acepta solo el nombre", () => {
    expect(esquemaCertificacion.parse({ nombre: "RPBI" })).toEqual({
      nombre: "RPBI",
      emisor: null,
      anio: null,
    });
  });
});

describe("esquemaCvPuesto", () => {
  const base = {
    sueldoMin: "$9,000",
    sueldoMax: "12000",
    turnos: ["matutino", "matutino", "mixto"],
    disponibilidad: "inmediata",
    trasladoMin: "30",
    habilidades: "Curaciones, toma de signos,  curaciones ,",
    idiomas: "",
  };

  it("normaliza sueldos, turnos y listas", () => {
    const d = esquemaCvPuesto.parse(base);
    expect(d.sueldoMin).toBe(9000);
    expect(d.turnos).toEqual(["matutino", "mixto"]);
    expect(d.trasladoMin).toBe(30);
    expect(d.habilidades).toEqual(["Curaciones", "toma de signos"]);
    expect(d.idiomas).toEqual([]);
    expect(d.resumen).toBeNull();
  });

  it("pide al menos un turno", () => {
    expect(mensaje(esquemaCvPuesto.safeParse({ ...base, turnos: [] }))).toContain("turno");
  });

  it("rechaza traslados fuera de la lista", () => {
    expect(esquemaCvPuesto.safeParse({ ...base, trasladoMin: "20" }).success).toBe(false);
  });

  it("rechaza sueldo máximo menor al mínimo", () => {
    const r = esquemaCvPuesto.safeParse({ ...base, sueldoMin: "15000" });
    expect(r.error?.issues[0]?.path).toEqual(["sueldoMax"]);
  });

  it("limita el resumen a 400 caracteres", () => {
    expect(esquemaCvPuesto.safeParse({ ...base, resumen: "a".repeat(401) }).success).toBe(false);
  });

  it("limita a 20 habilidades", () => {
    const muchas = Array.from({ length: 21 }, (_, i) => `h${i}`).join(",");
    expect(esquemaCvPuesto.safeParse({ ...base, habilidades: muchas }).success).toBe(false);
  });
});

describe("quién ve mi CV", () => {
  const id = "e1000000-0000-4000-8000-000000000001";

  it("la casilla sin marcar es que no me encuentren", () => {
    expect(esquemaPrivacidad.parse({ intencion: "visibilidad" })).toMatchObject({ visible: false });
    expect(esquemaPrivacidad.parse({ intencion: "visibilidad", visible: "on" })).toMatchObject({
      visible: true,
    });
  });

  it("ocultar y mostrar piden una empresa; lo demás no", () => {
    expect(esquemaPrivacidad.safeParse({ intencion: "ocultar", empresa: id }).success).toBe(true);
    expect(esquemaPrivacidad.safeParse({ intencion: "mostrar", empresa: "x" }).success).toBe(false);
    expect(esquemaPrivacidad.safeParse({ intencion: "ya_no_busco" }).success).toBe(true);
    expect(mensaje(esquemaPrivacidad.safeParse({ intencion: "otra" }))).toBe("Acción desconocida");
  });

  it("una búsqueda rara no falla: se busca nada", () => {
    expect(esquemaEmpresaBuscada.parse({ empresa: "  Jardín " }).empresa).toBe("Jardín");
    expect(esquemaEmpresaBuscada.parse({}).empresa).toBe("");
    expect(esquemaEmpresaBuscada.parse({ empresa: "x".repeat(61) }).empresa).toBe("");
  });
});
