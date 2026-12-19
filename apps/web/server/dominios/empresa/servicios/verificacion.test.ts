import { describe, expect, it } from "vitest";
import { EntradaInvalida, NoEncontrado, Prohibido } from "../../../nucleo";
import type { RepositorioConstancias } from "../repositorios/constancias";
import { type RepositorioVerificacion, VerificacionRechazada } from "../repositorios/verificacion";
import type { Local, MiEmpresa, Resolucion, RfcDeEmpresa } from "../tipos";
import { CLINICA, empresaDe, LAURA, MARIO, repoEmpresaFalso } from "./apoyo-pruebas";
import { crearServicioVerificacion, tipoDeConstancia } from "./verificacion";

const PDF = new TextEncoder().encode("%PDF-1.7 prueba");
const FISCALES = { rfc: "HFJ010101AA1", razonSocial: "Hospital Ficticio SC", cpFiscal: "57000" };
const DOMICILIO = { domicilio: "Calle Ficticia 1, Centro", municipio: "Toluca", cp: "50000" };
const RFC: RfcDeEmpresa = { id: "rfc-1", ...FISCALES, constanciaRuta: null, verificado: false };
const LOCAL: Local = {
  id: "local-1",
  nombreCorto: null,
  domicilio: null,
  municipio: "Toluca",
  cp: null,
  estadoVerificacion: "pendiente",
};

function montar(
  o: {
    empresa?: Partial<MiEmpresa>;
    rfc?: RfcDeEmpresa | null;
    locales?: Local[];
    resolucion?: Resolucion | null;
    falla?: Partial<Record<"rfc" | "local" | "enviar", string>>;
  } = {},
) {
  const llamadas: string[] = [];
  const empresa = {
    ...empresaDe(),
    verificada: false,
    estadoVerificacion: "sin_datos" as const,
    ...o.empresa,
  };
  const tronar = (pista?: string) => {
    if (pista) throw new VerificacionRechazada(pista);
  };
  const repo: RepositorioVerificacion = {
    rfcVigente: async () => o.rfc ?? null,
    async crearRfc(id, empresaId, d) {
      tronar(o.falla?.rfc);
      llamadas.push(`crearRfc:${id}:${empresaId}:${d.rfc}`);
    },
    async actualizarRfc(id) {
      tronar(o.falla?.rfc);
      llamadas.push(`actualizarRfc:${id}`);
    },
    async ponerConstancia(id, ruta) {
      llamadas.push(`ruta:${id}:${ruta}`);
    },
    locales: async () => o.locales ?? [LOCAL],
    async crearLocal(id, empresaId, c) {
      tronar(o.falla?.local);
      llamadas.push(`crearLocal:${id}:${empresaId}:${c.nombreCorto}`);
    },
    async actualizarLocal(id) {
      tronar(o.falla?.local);
      llamadas.push(`actualizarLocal:${id}`);
    },
    ultimaResolucion: async () => o.resolucion ?? null,
    async enviar() {
      tronar(o.falla?.enviar);
      llamadas.push("enviar");
    },
  };
  const constancias: RepositorioConstancias = {
    async guardar(ruta, _bytes, tipo) {
      llamadas.push(`subir:${ruta}:${tipo}`);
    },
    leer: async () => ({ bytes: new ArrayBuffer(1), tipoMime: "application/pdf" }),
  };
  const servicio = crearServicioVerificacion({
    empresas: repoEmpresaFalso({ [LAURA]: empresa }).repo,
    repo,
    constancias,
    nuevoId: () => "nuevo",
    ahora: () => new Date("2026-12-19T12:00:00Z"),
  });
  return { servicio, llamadas };
}

/** Los campos con error de lo que lanzó, o falla la prueba. */
async function camposDe(promesa: Promise<unknown>) {
  const error = await promesa.then(
    () => null,
    (e) => e,
  );
  expect(error).toBeInstanceOf(EntradaInvalida);
  return Object.keys((error as EntradaInvalida).campos);
}

describe("quién y cuándo", () => {
  it("solo el dueño ve y cambia los datos de verificación", async () => {
    for (const rol of ["encargado", "reclutador"] as const) {
      const { servicio, llamadas } = montar({ empresa: { rol }, rfc: RFC });
      await expect(servicio.expediente(LAURA)).rejects.toBeInstanceOf(Prohibido);
      await expect(servicio.constancia(LAURA)).rejects.toBeInstanceOf(Prohibido);
      await expect(
        servicio.guardarLocal(LAURA, null, { ...DOMICILIO, nombreCorto: "Neza" }),
      ).rejects.toBeInstanceOf(Prohibido);
      expect(llamadas).toEqual([]);
    }
    await expect(montar().servicio.expediente(MARIO)).rejects.toThrow(/empresa/);
  });

  it.each(["en_revision", "verificada"] as const)("con la empresa %s no se cambian", async (e) => {
    const { servicio, llamadas } = montar({ empresa: { estadoVerificacion: e }, rfc: RFC });
    const captura = { fiscales: FISCALES, domicilio: DOMICILIO, constancia: PDF };
    expect(await camposDe(servicio.guardar(LAURA, captura))).toEqual(["formulario"]);
    expect(await camposDe(servicio.enviar(LAURA, captura))).toEqual(["formulario"]);
    expect(llamadas).toEqual([]);
  });

  it("rechazada: espera 30 días y enseña el motivo", async () => {
    const con = (fecha: string) =>
      montar({
        empresa: { estadoVerificacion: "rechazada" },
        resolucion: { resultado: "rechazada", nota: "No coincide", fecha },
      }).servicio.expediente(LAURA);
    const reciente = await con("2026-12-01T12:00:00Z");
    expect([reciente.editable, reciente.puedeReintentarEl, reciente.motivo]).toEqual([
      false,
      "2026-12-31T12:00:00.000Z",
      "No coincide",
    ]);
    expect((await con("2026-11-19T11:00:00Z")).editable).toBe(true);
  });
});

describe("guardar y enviar", () => {
  it("guarda RFC, constancia y domicilio, en ese orden, y lo manda a revisión", async () => {
    const { servicio, llamadas } = montar();
    await servicio.enviar(LAURA, { fiscales: FISCALES, domicilio: DOMICILIO, constancia: PDF });
    expect(llamadas).toEqual([
      `crearRfc:nuevo:${CLINICA}:HFJ010101AA1`,
      `subir:${CLINICA}/nuevo:application/pdf`,
      `ruta:nuevo:${CLINICA}/nuevo`,
      "actualizarLocal:local-1",
      "enviar",
    ]);
  });

  it("sin constancia no se envía, salvo que ya esté guardada", async () => {
    const captura = { fiscales: FISCALES, domicilio: DOMICILIO, constancia: null };
    const sin = montar({ rfc: RFC });
    expect(await camposDe(sin.servicio.enviar(LAURA, captura))).toEqual(["constancia"]);
    expect(sin.llamadas).toEqual([]);
    const con = montar({ rfc: { ...RFC, constanciaRuta: "x/y" } });
    await con.servicio.enviar(LAURA, captura);
    expect(con.llamadas).toEqual(["actualizarRfc:rfc-1", "actualizarLocal:local-1", "enviar"]);
  });

  it("con varios locales, todos llevan nombre y domicilio", async () => {
    const listo = { ...LOCAL, ...DOMICILIO, nombreCorto: "Neza" };
    const captura = { fiscales: FISCALES, domicilio: null, constancia: PDF };
    const falta = montar({ locales: [listo, { ...LOCAL, id: "2", nombreCorto: "Metepec" }] });
    expect(await camposDe(falta.servicio.enviar(LAURA, captura))).toEqual(["locales"]);
    expect(falta.llamadas).toEqual([]);
    const completo = montar({ locales: [listo, { ...listo, id: "2", nombreCorto: "Metepec" }] });
    await completo.servicio.enviar(LAURA, captura);
    expect(completo.llamadas.at(-1)).toBe("enviar");
  });

  it("un avance guarda solo lo que ya escribió", async () => {
    const { servicio, llamadas } = montar();
    await servicio.guardar(LAURA, { fiscales: null, domicilio: DOMICILIO, constancia: null });
    expect(llamadas).toEqual(["actualizarLocal:local-1"]);
    expect(
      await camposDe(servicio.guardar(LAURA, { fiscales: null, domicilio: null, constancia: PDF })),
    ).toEqual(["rfc"]);
  });

  it("explica cuando el RFC ya es de otra empresa", async () => {
    const { servicio } = montar({ falla: { rfc: "repetido" } });
    expect(
      await camposDe(
        servicio.guardar(LAURA, { fiscales: FISCALES, domicilio: null, constancia: null }),
      ),
    ).toEqual(["rfc"]);
  });

  it("un archivo que no es PDF ni imagen no se guarda, aunque diga serlo", async () => {
    const { servicio, llamadas } = montar();
    const constancia = new TextEncoder().encode("<html><script>");
    expect(
      await camposDe(
        servicio.enviar(LAURA, { fiscales: FISCALES, domicilio: DOMICILIO, constancia }),
      ),
    ).toEqual(["constancia"]);
    expect(llamadas).toEqual([]);
  });

  it("reconoce el formato por sus primeros bytes", () => {
    expect(tipoDeConstancia(PDF)).toBe("application/pdf");
    expect(tipoDeConstancia(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(tipoDeConstancia(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe("image/png");
    expect(tipoDeConstancia(new Uint8Array())).toBeNull();
  });
});

describe("locales", () => {
  const datos = { ...DOMICILIO, nombreCorto: "Neza" };

  it("agrega uno nuevo y cambia los suyos, no los de otra empresa", async () => {
    const { servicio, llamadas } = montar();
    expect(await servicio.guardarLocal(LAURA, null, datos)).toBe("nuevo");
    expect(await servicio.guardarLocal(LAURA, "local-1", datos)).toBe("local-1");
    expect(llamadas).toEqual([`crearLocal:nuevo:${CLINICA}:Neza`, "actualizarLocal:local-1"]);
    await expect(servicio.guardarLocal(LAURA, "ajeno", datos)).rejects.toBeInstanceOf(NoEncontrado);
  });

  it("verificada: abre otro local, pero no cambia uno ya revisado", async () => {
    const { servicio } = montar({
      empresa: { estadoVerificacion: "verificada", verificada: true },
      locales: [{ ...LOCAL, estadoVerificacion: "verificada" }],
    });
    expect(await servicio.guardarLocal(LAURA, null, datos)).toBe("nuevo");
    expect(await camposDe(servicio.guardarLocal(LAURA, "local-1", datos))).toEqual(["formulario"]);
  });

  it("dos locales no se llaman igual", async () => {
    const { servicio } = montar({ falla: { local: "repetido" } });
    expect(await camposDe(servicio.guardarLocal(LAURA, null, datos))).toEqual(["nombreCorto"]);
  });
});
