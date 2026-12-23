import { describe, expect, it } from "vitest";
import { EntradaInvalida, NoEncontrado, Prohibido } from "../../../nucleo";
import type { RepositorioDocumentos } from "../repositorios/documentos";
import { type RepositorioVerificacion, VerificacionRechazada } from "../repositorios/verificacion";
import type { MiEmpresa, Resolucion, RfcDeEmpresa, Sucursal } from "../tipos";
import { CLINICA, empresaDe, LAURA, MARIO, repoEmpresaFalso } from "./apoyo-pruebas";
import { crearServicioVerificacion, tipoDeDocumento } from "./verificacion";

const PDF = new TextEncoder().encode("%PDF-1.7 prueba");
const FISCALES = { rfc: "HFJ010101AA1", razonSocial: "Hospital Ficticio SC", cpFiscal: "57000" };
const DOMICILIO = {
  domicilio: "Calle Ficticia 1, Centro",
  municipio: "Toluca",
  cp: "50000",
  latitud: null,
  longitud: null,
};
const RFC: RfcDeEmpresa = { id: "rfc-1", ...FISCALES, constanciaRuta: null, verificado: false };
const CON_CONSTANCIA = { ...RFC, constanciaRuta: "x/y" };
const SUCURSAL: Sucursal = {
  id: "sucursal-1",
  nombreCorto: null,
  domicilio: null,
  municipio: "Toluca",
  cp: null,
  latitud: null,
  longitud: null,
  estadoVerificacion: "pendiente",
};

function montar(
  o: {
    empresa?: Partial<MiEmpresa>;
    rfc?: RfcDeEmpresa | null;
    sucursales?: Sucursal[];
    resolucion?: Resolucion | null;
    generico?: boolean;
    archivos?: string[];
    constancias?: string[];
    usados?: string[];
    falla?: Partial<Record<"rfc" | "sucursal" | "enviar", string>>;
    /** Texto que "trae" la constancia en PDF (D-075). */
    textoPdf?: string;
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
    idsDeRfc: async () => o.usados ?? [],
    sucursales: async () => o.sucursales ?? [SUCURSAL],
    async crearSucursal(id, empresaId, c) {
      tronar(o.falla?.sucursal);
      llamadas.push(`crearSucursal:${id}:${empresaId}:${c.nombreCorto}`);
    },
    async actualizarSucursal(id) {
      tronar(o.falla?.sucursal);
      llamadas.push(`actualizarSucursal:${id}`);
    },
    async nombrarSucursal(id, nombre) {
      llamadas.push(`nombrar:${id}:${nombre}`);
    },
    necesitaIdentificacion: async () => o.generico ?? false,
    ultimaResolucion: async () => o.resolucion ?? null,
    async enviar() {
      tronar(o.falla?.enviar);
      llamadas.push("enviar");
    },
  };
  const documentos: RepositorioDocumentos = {
    async guardar(bucket, ruta, _bytes, tipo) {
      llamadas.push(`subir:${bucket}:${ruta}:${tipo}`);
    },
    listar: async (bucket) =>
      ((bucket === "identificaciones" ? o.archivos : o.constancias) ?? []).map((nombre) => ({
        nombre,
        bytes: 1000,
        tipo: "application/pdf",
      })),
    async quitar(bucket, rutas) {
      llamadas.push(`quitar:${bucket}:${rutas.join("+")}`);
    },
    leer: async () => ({ bytes: PDF.slice().buffer, tipoMime: "application/pdf" }),
  };
  const servicio = crearServicioVerificacion({
    empresas: repoEmpresaFalso({ [LAURA]: empresa }).repo,
    repo,
    documentos,
    leerPdf: async () => o.textoPdf ?? null,
    geocodificar: async () => ({ latitud: 19.28, longitud: -99.65 }),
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
        servicio.guardarSucursal(LAURA, null, {
          ...DOMICILIO,
          nombreCorto: "Neza",
          nombreActual: null,
        }),
      ).rejects.toBeInstanceOf(Prohibido);
      expect(llamadas).toEqual([]);
    }
    await expect(montar().servicio.expediente(MARIO)).rejects.toThrow(/empresa/);
  });

  it.each(["en_revision", "verificada"] as const)("con la empresa %s no se cambian", async (e) => {
    const { servicio, llamadas } = montar({ empresa: { estadoVerificacion: e }, rfc: RFC });
    const fijo = ["formulario"];
    const fiscales = { fiscales: FISCALES, parcial: false };
    expect(await camposDe(servicio.guardarFiscales(LAURA, fiscales))).toEqual(fijo);
    expect(await camposDe(servicio.guardarDomicilio(LAURA, DOMICILIO))).toEqual(fijo);
    expect(await camposDe(servicio.subirDocumento(LAURA, "frente", PDF))).toEqual(fijo);
    expect(await camposDe(servicio.quitarDocumento(LAURA, "constancia"))).toEqual(fijo);
    expect(await camposDe(servicio.enviar(LAURA))).toEqual(fijo);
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

describe("documentos", () => {
  it("la constancia se sube antes del RFC y después el RFC toma ese id", async () => {
    const antes = montar();
    await antes.servicio.subirDocumento(LAURA, "constancia", PDF);
    expect(antes.llamadas).toEqual([`subir:constancias-fiscales:${CLINICA}/nuevo:application/pdf`]);
    const despues = montar({ constancias: ["subida"] });
    await despues.servicio.guardarFiscales(LAURA, { fiscales: FISCALES, parcial: false });
    expect(despues.llamadas).toEqual([
      `crearRfc:subida:${CLINICA}:HFJ010101AA1`,
      `ruta:subida:${CLINICA}/subida`,
    ]);
  });

  it("subir otra reemplaza la misma, y quitarla suelta la ruta del RFC", async () => {
    const sin = montar({ constancias: ["subida"] });
    await sin.servicio.subirDocumento(LAURA, "constancia", PDF);
    expect(sin.llamadas).toEqual([`subir:constancias-fiscales:${CLINICA}/subida:application/pdf`]);
    const con = montar({ rfc: CON_CONSTANCIA, constancias: ["rfc-1"] });
    await con.servicio.quitarDocumento(LAURA, "constancia");
    expect(con.llamadas).toEqual([
      "ruta:rfc-1:null",
      `quitar:constancias-fiscales:${CLINICA}/rfc-1`,
    ]);
  });

  it("la constancia de un RFC rechazado no cuenta para el nuevo", async () => {
    const { servicio } = montar({ constancias: ["viejo"], usados: ["viejo"] });
    expect((await servicio.expediente(LAURA)).constancia).toBeNull();
  });

  it("un archivo que no es PDF ni imagen no se guarda, aunque diga serlo", async () => {
    const { servicio, llamadas } = montar({ generico: true });
    const malo = new TextEncoder().encode("<html><script>");
    for (const documento of ["constancia", "frente"] as const) {
      expect(await camposDe(servicio.subirDocumento(LAURA, documento, malo))).toEqual([documento]);
    }
    expect(llamadas).toEqual([]);
  });

  it("la identificación va por lados", async () => {
    const { servicio, llamadas } = montar({ generico: true, archivos: ["frente"] });
    await servicio.subirDocumento(LAURA, "reverso", PDF);
    await servicio.quitarDocumento(LAURA, "frente");
    expect(llamadas).toEqual([
      `subir:identificaciones:${CLINICA}/reverso:application/pdf`,
      `quitar:identificaciones:${CLINICA}/frente`,
    ]);
  });
});

describe("datos fiscales", () => {
  it("para seguir hace falta la constancia", async () => {
    const captura = { fiscales: FISCALES, parcial: false };
    const sin = montar({ rfc: RFC });
    expect(await camposDe(sin.servicio.guardarFiscales(LAURA, captura))).toEqual(["constancia"]);
    expect(sin.llamadas).toEqual([]);
    const con = montar({ rfc: CON_CONSTANCIA, constancias: ["rfc-1"] });
    await con.servicio.guardarFiscales(LAURA, captura);
    expect(con.llamadas).toEqual(["actualizarRfc:rfc-1"]);
  });

  it("guardar y salir acepta lo que haya", async () => {
    const { servicio, llamadas } = montar();
    await servicio.guardarFiscales(LAURA, { fiscales: null, parcial: true });
    expect(llamadas).toEqual([]);
    await servicio.guardarFiscales(LAURA, { fiscales: FISCALES, parcial: true });
    expect(llamadas).toEqual([`crearRfc:nuevo:${CLINICA}:HFJ010101AA1`]);
  });

  it("explica cuando el RFC ya es de otra empresa", async () => {
    const { servicio } = montar({ falla: { rfc: "repetido" }, constancias: ["subida"] });
    expect(
      await camposDe(servicio.guardarFiscales(LAURA, { fiscales: FISCALES, parcial: false })),
    ).toEqual(["rfc"]);
  });

  it("reconoce el formato por sus primeros bytes", () => {
    expect(tipoDeDocumento(PDF)).toBe("application/pdf");
    expect(tipoDeDocumento(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(tipoDeDocumento(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe("image/png");
    expect(tipoDeDocumento(new Uint8Array())).toBeNull();
  });
});

describe("enviar a revisión", () => {
  const LISTA = { ...SUCURSAL, ...DOMICILIO };

  it("lleva a la primera pantalla que falta y solo envía con todo", async () => {
    const falta = async (o: Parameters<typeof montar>[0]) => {
      const { servicio, llamadas } = montar(o);
      const r = await servicio.enviar(LAURA);
      return [r.falta, llamadas.includes("enviar")];
    };
    // El orden es el de las etapas (D-073): dónde contratas, constancia, contacto, INE.
    expect(await falta({})).toEqual(["domicilio", false]);
    expect(await falta({ sucursales: [LISTA] })).toEqual(["fiscales", false]);
    expect(await falta({ rfc: CON_CONSTANCIA, sucursales: [LISTA] })).toEqual([null, true]);
    const sinContacto = { rfc: CON_CONSTANCIA, sucursales: [LISTA], empresa: { celular: null } };
    expect(await falta(sinContacto)).toEqual(["contacto", false]);
    const generico = { rfc: CON_CONSTANCIA, sucursales: [LISTA], generico: true };
    expect(await falta(generico)).toEqual(["identificacion", false]);
    expect(await falta({ ...generico, archivos: ["frente"] })).toEqual(["identificacion", false]);
    expect(await falta({ ...generico, archivos: ["frente", "reverso"] })).toEqual([null, true]);
  });

  it("con varias sucursales, todas llevan nombre y domicilio", async () => {
    const neza = { ...LISTA, nombreCorto: "Neza" };
    const sin = montar({ rfc: CON_CONSTANCIA, sucursales: [neza, { ...LISTA, id: "2" }] });
    expect(await sin.servicio.enviar(LAURA)).toEqual({ falta: "domicilio" });
    const con = montar({
      rfc: CON_CONSTANCIA,
      sucursales: [neza, { ...LISTA, id: "2", nombreCorto: "Metepec" }],
    });
    expect(await con.servicio.enviar(LAURA)).toEqual({ falta: null });
  });
});

describe("sucursales", () => {
  const datos = { ...DOMICILIO, nombreCorto: "Neza", nombreActual: "Centro" };

  it("agrega uno nuevo y cambia los suyos, no los de otra empresa", async () => {
    const { servicio, llamadas } = montar();
    expect(await servicio.guardarSucursal(LAURA, null, datos)).toBe("nuevo");
    expect(await servicio.guardarSucursal(LAURA, "sucursal-1", datos)).toBe("sucursal-1");
    expect(llamadas).toEqual([
      "nombrar:sucursal-1:Centro",
      `crearSucursal:nuevo:${CLINICA}:Neza`,
      "actualizarSucursal:sucursal-1",
    ]);
    await expect(servicio.guardarSucursal(LAURA, "ajeno", datos)).rejects.toBeInstanceOf(
      NoEncontrado,
    );
  });

  it("verificada: abre otra sucursal, pero no cambia uno ya revisado", async () => {
    const { servicio } = montar({
      empresa: { estadoVerificacion: "verificada", verificada: true },
      sucursales: [{ ...SUCURSAL, estadoVerificacion: "verificada" }],
    });
    expect(await servicio.guardarSucursal(LAURA, null, datos)).toBe("nuevo");
    expect(await camposDe(servicio.guardarSucursal(LAURA, "sucursal-1", datos))).toEqual([
      "formulario",
    ]);
  });

  it("al abrir la segunda, la primera también necesita un nombre distinto", async () => {
    const { servicio, llamadas } = montar();
    const sin = servicio.guardarSucursal(LAURA, null, { ...datos, nombreActual: null });
    expect(await camposDe(sin)).toEqual(["nombreActual"]);
    const igual = servicio.guardarSucursal(LAURA, null, { ...datos, nombreActual: "NEZA" });
    expect(await camposDe(igual)).toEqual(["nombreCorto"]);
    expect(llamadas).toEqual([]);
  });

  it("dos sucursales no se llaman igual", async () => {
    const { servicio } = montar({ falla: { sucursal: "repetido" } });
    expect(await camposDe(servicio.guardarSucursal(LAURA, null, datos))).toEqual(["nombreCorto"]);
  });
});

describe("constancia que se lee sola (D-075)", () => {
  const TEXTO =
    "RFC: HFJ010101AA1 Denominación/Razón Social: HOSPITAL FICTICIO SC Estatus en el padrón: ACTIVO Código Postal:57000";

  it("al subirla en PDF regresa los datos para llenar el formulario, sin estatus ni folio", async () => {
    const { servicio } = montar({ textoPdf: TEXTO });
    expect(await servicio.subirDocumento(LAURA, "constancia", PDF)).toEqual({
      datos: { rfc: "HFJ010101AA1", razonSocial: "HOSPITAL FICTICIO SC", cpFiscal: "57000" },
    });
  });

  it("una foto o un PDF sin texto no regresa datos", async () => {
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    expect(
      await montar({ textoPdf: TEXTO }).servicio.subirDocumento(LAURA, "constancia", jpg),
    ).toEqual({ datos: null });
    expect(await montar().servicio.subirDocumento(LAURA, "constancia", PDF)).toEqual({
      datos: null,
    });
  });

  it("no deja escribir un RFC distinto al de la constancia", async () => {
    const { servicio, llamadas } = montar({ textoPdf: TEXTO, constancias: ["c1"] });
    const otro = { ...FISCALES, rfc: "ABC010101AA1" };
    expect(
      await camposDe(servicio.guardarFiscales(LAURA, { fiscales: otro, parcial: false })),
    ).toEqual(["rfc"]);
    expect(llamadas.some((l) => l.startsWith("crearRfc"))).toBe(false);
    await servicio.guardarFiscales(LAURA, { fiscales: FISCALES, parcial: false });
    expect(llamadas.some((l) => l.startsWith("crearRfc"))).toBe(true);
  });

  it("una constancia con el RFC suspendido se pide otra vez", async () => {
    const suspendido = TEXTO.replace("ACTIVO", "SUSPENDIDO");
    const { servicio } = montar({ textoPdf: suspendido, constancias: ["c1"] });
    expect(
      await camposDe(servicio.guardarFiscales(LAURA, { fiscales: FISCALES, parcial: false })),
    ).toEqual(["constancia"]);
  });
});

describe("ubicar en el mapa (D-074)", () => {
  it("solo el dueño busca su domicilio", async () => {
    expect(await montar().servicio.ubicar(LAURA, DOMICILIO)).toEqual({
      latitud: 19.28,
      longitud: -99.65,
    });
    const encargado = montar({ empresa: { rol: "encargado" } });
    await expect(encargado.servicio.ubicar(LAURA, DOMICILIO)).rejects.toBeInstanceOf(Prohibido);
  });
});
