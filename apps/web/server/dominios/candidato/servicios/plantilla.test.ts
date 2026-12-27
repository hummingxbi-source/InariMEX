import { describe, expect, it } from "vitest";
import type { Cv } from "../tipos";
import { aDatosPlantilla, formatoCelular } from "./plantilla";

const cv: Cv = {
  candidatoId: "x",
  nombre: "Ana López",
  correo: "ana@prueba.test",
  celular: "5512345678",
  municipio: "Metepec",
  codigoPostal: "52140",
  colonia: "Colonia Ficticia",
  sector: "salud",
  puestoDeseado: "Enfermera",
  tieneFoto: false,
  fotoRuta: null,
  sinExperiencia: false,
  sueldoMin: 9000,
  sueldoMax: 12000,
  turnos: ["matutino", "mixto", "fines_de_semana"],
  disponibilidad: "inmediata",
  trasladoMin: 30,
  habilidades: ["Curaciones"],
  idiomas: [],
  resumen: null,
  camposSector: null,
  diseno: "clasico",
  visible: true,
  experiencias: [
    {
      id: "e",
      puesto: "Auxiliar",
      empresa: "Clínica",
      inicio: "2022-03-01",
      fin: null,
      actividades: null,
    },
  ],
  formaciones: [
    {
      id: "f",
      grado: "licenciatura",
      escuela: "UAEM",
      carrera: "Enfermería",
      inicio: 2015,
      fin: 2019,
      enCurso: false,
      cedula: "1234567",
    },
  ],
  certificaciones: [{ id: "c", nombre: "RPBI", emisor: null, anio: 2022 }],
};

describe("aDatosPlantilla", () => {
  it("arma los textos del CV impreso", () => {
    const d = aDatosPlantilla(cv);
    expect(d.contacto).toEqual(["ana@prueba.test", "55 1234 5678", "Metepec"]);
    expect(d.experiencias[0]?.periodo).toBe("mar 2022 – actual");
    expect(d.formaciones[0]).toMatchObject({
      titulo: "Licenciatura en Enfermería",
      periodo: "2015 – 2019",
      detalle: "Cédula profesional 1234567",
    });
    expect(d.certificaciones[0]?.detalle).toBe("2022");
    expect(d.preferencias).toEqual([
      "Turno matutino, mixto y fines de semana",
      "Disponible de inmediato",
      "Sueldo esperado: $9,000 a $12,000",
    ]);
  });

  it("no imprime dónde vive: ni código postal ni colonia (D-132)", () => {
    const impreso = JSON.stringify(aDatosPlantilla(cv));
    expect(impreso).not.toContain("52140");
    expect(impreso).not.toContain("Colonia Ficticia");
  });

  it("omite lo que no hay y respeta 'sin experiencia'", () => {
    const d = aDatosPlantilla({
      ...cv,
      celular: null,
      sinExperiencia: true,
      turnos: [],
      disponibilidad: null,
      sueldoMin: null,
      sueldoMax: null,
      nombre: null,
    });
    expect(d.contacto).toEqual(["ana@prueba.test", "Metepec"]);
    expect(d.experiencias).toEqual([]);
    expect(d.preferencias).toEqual([]);
    expect(d.nombre).toBe("Tu nombre");
  });

  it("formación en curso", () => {
    const d = aDatosPlantilla({
      ...cv,
      formaciones: cv.formaciones.map((f) => ({ ...f, enCurso: true, fin: null, carrera: null })),
    });
    expect(d.formaciones[0]).toMatchObject({ titulo: "Licenciatura", periodo: "2015 – en curso" });
  });
});

describe("formatoCelular", () => {
  it("separa el celular en bloques", () => {
    expect(formatoCelular("5512345678")).toBe("55 1234 5678");
    expect(formatoCelular("123")).toBe("123");
  });
});
