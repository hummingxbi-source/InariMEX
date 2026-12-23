import { describe, expect, it, vi } from "vitest";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import {
  type Anotacion,
  type Archivo,
  type BucketDeRevision,
  type EmpresaRevisada,
  type EnCola,
  type RepositorioVerificaciones,
  ResolucionRechazada,
  type RfcRevisado,
  type SucursalRevisada,
} from "../repositorios/verificacion";
import { crearServicioVerificaciones, MENSAJES_VERIFICACION } from "./verificacion";

const ID = "e1000000-0000-4000-8000-000000000012";
const RFC = "f1000000-0000-4000-8000-000000000001";
const ANTES = "2026-12-20T10:00:00Z";
const DECISION = "2026-12-21T10:00:00Z";
const DESPUES = "2026-12-22T10:00:00Z";

const enviada = (id: number): Anotacion => ({
  id,
  tipo: "resolucion",
  resultado: "enviada",
  nota: null,
  fecha: ANTES,
  parteId: null,
});

/** Una base de mentiras que cambia de estado al resolver, como la de verdad. */
function preparar({
  estado = "en_revision" as EmpresaRevisada["estado"],
  persona = "fisica" as RfcRevisado["persona"],
  rfcEstado = "pendiente" as RfcRevisado["estado"],
  historial = [enviada(7)],
  sucursales = [] as SucursalRevisada[],
  ineSubida = ANTES,
  cambios = {} as Partial<RepositorioVerificaciones>,
} = {}) {
  const empresa: EmpresaRevisada = {
    id: ID,
    nombre: "Escuela Ejemplo",
    sector: "escuelas",
    marca: null,
    sede: null,
    descripcion: null,
    estado,
    seguridad: "normal",
  };
  const rfc: RfcRevisado = {
    id: RFC,
    rfc: "EEH020202BB2",
    razonSocial: "Escuela Ejemplo",
    cpFiscal: "50000",
    persona,
    estado: rfcEstado,
    constanciaRuta: `${ID}/${RFC}`,
    actualizadoEn: ANTES,
  };
  const guardados: Record<BucketDeRevision, Archivo[]> = {
    identificaciones: ["frente", "reverso"].map((nombre) => ({
      nombre,
      actualizadoEn: ineSubida,
    })),
    "constancias-fiscales": [{ nombre: RFC, actualizadoEn: ANTES }],
  };
  const repo: RepositorioVerificaciones = {
    empresasEnRevision: vi.fn(async () => []),
    sucursalesPendientes: vi.fn(async () => []),
    rfcPendientes: vi.fn(async () => []),
    empresa: vi.fn(async () => ({ ...empresa })),
    rfcs: vi.fn(async () => [{ ...rfc }]),
    sucursales: vi.fn(async () => sucursales),
    historial: vi.fn(async () => historial),
    responsables: vi.fn(async () => []),
    mismoNombre: vi.fn(async () => []),
    mismoRfc: vi.fn(async () => []),
    cerradasConRfc: vi.fn(async () => []),
    lista69b: vi.fn(async () => null),
    enLista69b: vi.fn(async () => []),
    coincidencias69b: vi.fn(async () => []),
    anotarRevision69b: vi.fn(async () => undefined),
    buscar: vi.fn(async () => []),
    detenidas: vi.fn(async () => []),
    eventosSeguridad: vi.fn(async () => []),
    cambiarSeguridad: vi.fn(async () => undefined),
    resolver: vi.fn(async (_tipo: string, _id: string, resultado: string) => {
      if (resultado === "correccion_pedida") {
        empresa.estado = "correccion_pedida";
        return;
      }
      empresa.estado = resultado === "aprobada" ? "verificada" : "rechazada";
      rfc.estado = resultado === "aprobada" ? "verificado" : "rechazado";
      historial.unshift({ ...enviada(8), resultado, fecha: DECISION });
    }),
    anotarLlamada: vi.fn(async () => undefined),
    archivos: vi.fn(async (bucket: BucketDeRevision) => guardados[bucket]),
    leer: vi.fn(async () => ({ bytes: new ArrayBuffer(1), tipoMime: "image/png" })),
    quitar: vi.fn(async (bucket: BucketDeRevision, _id: string, nombres: string[]) => {
      guardados[bucket] = guardados[bucket].filter((a) => !nombres.includes(a.nombre));
    }),
    constanciaBorrada: vi.fn(async () => {
      rfc.constanciaRuta = null;
    }),
    identificacionBorrada: vi.fn(async () => undefined),
    documentoAbierto: vi.fn(async () => undefined),
    resueltasConIdentificacion: vi.fn(async () => []),
    resueltasConConstancia: vi.fn(async () => []),
    ...cambios,
  };
  return { repo, guardados, servicio: crearServicioVerificaciones(repo) };
}

const decision = (resultado: "aprobada" | "correccion_pedida" | "rechazada", version = "7") => ({
  tipo: "organizacion" as const,
  id: ID,
  version,
  resultado,
  nota: "Motivo",
});

async function camposDe(promesa: Promise<unknown>) {
  const error = await promesa.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(EntradaInvalida);
  return (error as EntradaInvalida).campos;
}

describe("resolver", () => {
  it.each(["aprobada", "rechazada"] as const)(
    "%s: borra la INE y la constancia de persona física",
    async (resultado) => {
      const { servicio, repo, guardados } = preparar();
      expect(await servicio.resolver(ID, decision(resultado))).toEqual({ borrado: true });
      expect(guardados.identificaciones).toEqual([]);
      expect(guardados["constancias-fiscales"]).toEqual([]);
      expect(repo.constanciaBorrada).toHaveBeenCalledWith(RFC);
      expect(repo.identificacionBorrada).toHaveBeenCalledWith(ID);
      expect((await servicio.expediente(ID)).documentosPorBorrar).toBe(false);
    },
  );

  it("conserva la constancia de una persona moral", async () => {
    const { servicio, repo, guardados } = preparar({ persona: "moral" });
    await servicio.resolver(ID, decision("aprobada"));
    expect(guardados.identificaciones).toEqual([]);
    expect(guardados["constancias-fiscales"]).toHaveLength(1);
    expect(repo.constanciaBorrada).not.toHaveBeenCalled();
  });

  it("al pedir corrección no borra nada: la empresa lo va a volver a mandar", async () => {
    const { servicio, repo } = preparar();
    await servicio.resolver(ID, decision("correccion_pedida"));
    expect(repo.constanciaBorrada).not.toHaveBeenCalled();
    expect((await servicio.expediente(ID)).identidad).toMatchObject({ frente: true });
  });

  it("si la empresa volvió a mandar sus datos, no decide sobre lo que ya no es", async () => {
    const { servicio, repo } = preparar({ historial: [enviada(9), enviada(7)] });
    expect(await camposDe(servicio.resolver(ID, decision("aprobada", "7")))).toEqual({
      formulario: MENSAJES_VERIFICACION.cambio,
    });
    expect(repo.resolver).not.toHaveBeenCalled();
  });

  it("no resuelve algo de otra empresa", async () => {
    const { servicio, repo } = preparar();
    await camposDe(servicio.resolver(ID, { ...decision("aprobada"), id: RFC }));
    expect(repo.resolver).not.toHaveBeenCalled();
  });

  it("si falla el borrado, la decisión queda y se puede reintentar", async () => {
    const { servicio, repo } = preparar();
    vi.mocked(repo.quitar).mockRejectedValueOnce(new Error("sin red"));
    expect(await servicio.resolver(ID, decision("aprobada"))).toEqual({ borrado: false });
    expect((await servicio.expediente(ID)).documentosPorBorrar).toBe(true);
    await servicio.borrarDocumentos(ID);
    expect((await servicio.expediente(ID)).documentosPorBorrar).toBe(false);
  });

  it("si la base la rechaza, no borra documentos", async () => {
    const { servicio, repo } = preparar({
      cambios: {
        resolver: async () => {
          throw new ResolucionRechazada("transicion_invalida");
        },
      },
    });
    await camposDe(servicio.resolver(ID, decision("aprobada")));
    expect(repo.quitar).not.toHaveBeenCalled();
  });
});

it("busca cuentas ya borradas con los mismos RFC", async () => {
  const cerrada = { cerradaEn: ANTES, historial: [] };
  const { servicio, repo } = preparar({
    cambios: { cerradasConRfc: vi.fn(async () => [cerrada]) },
  });
  const { avisos, rfcs } = await servicio.expediente(ID);
  expect(avisos.cerradas).toEqual([cerrada]);
  expect(repo.cerradasConRfc).toHaveBeenCalledWith(rfcs.map((r) => r.rfc));
});

describe("pausar empresas", () => {
  const pausar = { desde: "normal", estado: "pausada", nota: "Dos reportes" } as const;

  it("guarda el cambio con su motivo", async () => {
    const { servicio, repo } = preparar();
    await servicio.cambiarSeguridad(ID, pausar);
    expect(repo.cambiarSeguridad).toHaveBeenCalledWith(ID, "pausada", "Dos reportes");
  });

  it("si otra persona ya la había suspendido, no la reactiva sin que lo vea", async () => {
    const { servicio, repo } = preparar();
    const datos = { desde: "pausada", estado: "normal", nota: "" } as const;
    expect(await camposDe(servicio.cambiarSeguridad(ID, datos))).toEqual({
      formulario: MENSAJES_VERIFICACION.seguridad,
    });
    expect(repo.cambiarSeguridad).not.toHaveBeenCalled();
  });

  it("si la base no acepta el cambio, pide revisar", async () => {
    const { servicio } = preparar({
      cambios: {
        cambiarSeguridad: vi.fn(async () => {
          throw new ResolucionRechazada("transicion_invalida");
        }),
      },
    });
    expect(await camposDe(servicio.cambiarSeguridad(ID, pausar))).toEqual({
      formulario: MENSAJES_VERIFICACION.seguridad,
    });
  });

  it.each([
    [null, false],
    [" a ", false],
    [" Clínica ", true],
  ])("busca %j: %s", async (texto, busca) => {
    const { servicio, repo } = preparar();
    expect(await servicio.buscar(texto)).toEqual(busca ? [] : null);
    if (busca) expect(repo.buscar).toHaveBeenCalledWith("Clínica");
    else expect(repo.buscar).not.toHaveBeenCalled();
  });
});

describe("lista 69-B", () => {
  const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();

  it.each([
    ["sin descargar", null, false],
    ["de esta semana", { corte: "30 de noviembre de 2026", revisadaEn: hace(7) }, true],
    ["vieja", { corte: "30 de junio de 2026", revisadaEn: hace(31) }, false],
  ])("%s", async (_caso, lista, alDia) => {
    const { servicio } = preparar({ cambios: { lista69b: vi.fn(async () => lista) } });
    expect((await servicio.expediente(ID)).lista69b).toMatchObject({
      corte: lista?.corte ?? null,
      alDia,
    });
  });

  it("busca los RFC de la empresa y pide sus coincidencias, no las de todas", async () => {
    const { servicio, repo } = preparar();
    await servicio.expediente(ID);
    expect(repo.enLista69b).toHaveBeenCalledWith(["EEH020202BB2"]);
    expect(repo.coincidencias69b).toHaveBeenCalledWith(ID);
  });

  it("anota la revisión solo si la empresa existe", async () => {
    const { servicio, repo } = preparar();
    await servicio.revisar69b(ID, { nota: "Ya lo aclaró" });
    expect(repo.anotarRevision69b).toHaveBeenCalledWith(ID, "Ya lo aclaró");
    vi.mocked(repo.empresa).mockResolvedValueOnce(null);
    await expect(servicio.revisar69b(ID, { nota: "x" })).rejects.toThrow(NoEncontrado);
    expect(repo.anotarRevision69b).toHaveBeenCalledTimes(1);
  });
});

describe("documentos de una empresa rechazada", () => {
  const rechazo: Anotacion = { ...enviada(8), resultado: "rechazada", fecha: DECISION };

  it.each([
    ["la que ya se revisó", ANTES, true],
    ["la que subió para volver a solicitar", DESPUES, false],
  ])("INE: %s", async (_caso, ineSubida, seBorra) => {
    const { servicio, guardados } = preparar({
      estado: "rechazada",
      persona: "moral",
      rfcEstado: "rechazado",
      historial: [rechazo],
      ineSubida,
    });
    await servicio.borrarDocumentos(ID);
    expect(guardados.identificaciones).toHaveLength(seBorra ? 0 : 2);
  });
});

describe("empresa ya verificada", () => {
  const sucursal: SucursalRevisada = {
    id: "a1000000-0000-4000-8000-000000000001",
    nombre: "Neza",
    domicilio: "Calle 1",
    municipio: "Nezahualcóyotl",
    cp: "57000",
    estado: "pendiente",
    actualizadoEn: ANTES,
  };
  const verificada = { estado: "verificada" as const, rfcEstado: "verificado" as const };

  it("revisa solo la sucursal nueva", async () => {
    const { servicio } = preparar({ ...verificada, sucursales: [sucursal] });
    expect((await servicio.expediente(ID)).porRevisar).toEqual({
      tipo: "sucursal",
      id: sucursal.id,
      version: ANTES,
    });
  });

  it("no la pide si todavía no tiene domicilio", async () => {
    const sucursales = [{ ...sucursal, domicilio: null }];
    const { servicio } = preparar({ ...verificada, sucursales });
    expect((await servicio.expediente(ID)).porRevisar).toBeNull();
  });

  it("si cambian la constancia de un RFC nuevo, cambia la versión", async () => {
    const { servicio, guardados } = preparar({ estado: "verificada" });
    const antes = (await servicio.expediente(ID)).porRevisar?.version;
    guardados["constancias-fiscales"] = [{ nombre: RFC, actualizadoEn: DESPUES }];
    expect((await servicio.expediente(ID)).porRevisar?.version).not.toBe(antes);
  });
});

describe("cola", () => {
  const espera = (id: string, desde: string): EnCola => ({
    tipo: "organizacion",
    id,
    empresaId: id,
    empresa: id,
    detalle: "",
    desde,
  });

  it("pone primero a quien lleva más tiempo esperando", async () => {
    const { servicio } = preparar({
      cambios: {
        empresasEnRevision: async () => [espera("nueva", DESPUES)],
        sucursalesPendientes: async () => [espera("vieja", ANTES)],
      },
    });
    expect((await servicio.cola()).porRevisar.map((e) => e.id)).toEqual(["vieja", "nueva"]);
  });

  it("avisa una vez de la empresa con documentos sin borrar", async () => {
    const empresa = { id: ID, nombre: "Escuela Ejemplo" };
    const { servicio } = preparar({
      estado: "verificada",
      rfcEstado: "verificado",
      cambios: {
        resueltasConIdentificacion: async () => [empresa],
        resueltasConConstancia: async () => [empresa],
      },
    });
    expect((await servicio.cola()).porBorrar).toEqual([empresa]);
  });
});

describe("documento", () => {
  it("lee la INE y la constancia de esa empresa", async () => {
    const { servicio, repo } = preparar();
    await servicio.documento(ID, "frente");
    expect(repo.leer).toHaveBeenLastCalledWith("identificaciones", `${ID}/frente`);
    await servicio.documento(ID, RFC);
    expect(repo.leer).toHaveBeenLastCalledWith("constancias-fiscales", `${ID}/${RFC}`);
  });

  it("anota en la bitácora cada documento que se abre", async () => {
    const { servicio, repo } = preparar();
    await servicio.documento(ID, "reverso");
    await servicio.documento(ID, RFC);
    expect(vi.mocked(repo.documentoAbierto).mock.calls).toEqual([
      [ID, "reverso"],
      [ID, "constancia"],
    ]);
  });

  it("si no se puede anotar, no lo entrega", async () => {
    const { servicio } = preparar({
      cambios: {
        documentoAbierto: async () => {
          throw new Error("sin base");
        },
      },
    });
    await expect(servicio.documento(ID, "frente")).rejects.toThrow("sin base");
  });

  it("no arma rutas con lo que venga en la dirección", async () => {
    const { servicio, repo } = preparar();
    await expect(servicio.documento(ID, "../otra/frente")).rejects.toBeInstanceOf(NoEncontrado);
    expect(repo.leer).not.toHaveBeenCalled();
  });
});
