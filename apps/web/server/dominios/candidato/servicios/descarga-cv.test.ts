import { describe, expect, it, vi } from "vitest";
import { NoEncontrado } from "../../../nucleo";
import type { RepositorioComprasCv } from "../repositorios/compras-cv";
import type { CompraDeCv, Cv } from "../tipos";
import { crearServicioDescargaCv, momentoDeCompra } from "./descarga-cv";
import { crearGeneradorPdf, crearPagos } from "./pago-y-pdf";
import { cvDePrueba } from "./plantilla.apoyo";

const EN_10_DIAS = new Date(Date.now() + 10 * 86_400_000).toISOString();
const AYER = new Date(Date.now() - 86_400_000).toISOString();

/** Una base de mentira, con las reglas de `comprar_cv` que importan aquí. */
function escenario({ foto = null as string | null, precio = 4900 } = {}) {
  const compras: (CompraDeCv & { version: unknown })[] = [];
  let bytes = new Uint8Array([1, 2, 3]);
  const repo: RepositorioComprasCv = {
    precio: vi.fn(async () => ({ centavos: precio, dias: 30 })),
    listar: vi.fn(async () => compras),
    leer: async (id) => compras.find((c) => c.id === id) ?? null,
    version: async (id) => (compras.find((c) => c.id === id)?.version as never) ?? null,
    comprar: vi.fn(async ({ huella, ...version }, centavos) => {
      if (centavos !== precio) return { ok: false as const, motivo: "precio_cambio" as const };
      const id = `compra-${compras.length + 1}`;
      compras.unshift({
        id,
        estado: precio === 0 ? "pagada" : "pendiente",
        origen: precio === 0 ? "contratado" : "pago",
        montoCentavos: precio,
        pagadaEn: precio === 0 ? AYER : null,
        vigenteHasta: precio === 0 ? EN_10_DIAS : null,
        creadaEn: AYER,
        huella,
        diseno: version.diseno,
        version,
      });
      return { ok: true as const, id };
    }),
    simularPago: vi.fn(async (id, resultado) => {
      const c = compras.find((x) => x.id === id);
      if (c) Object.assign(c, { estado: resultado, pagadaEn: AYER, vigenteHasta: EN_10_DIAS });
    }),
  };
  const leerFoto = vi.fn(async () => ({ bytes: bytes.buffer, tipoMime: "image/webp" }));
  const generar = vi.fn(async (_: { html: string; titulo: string; autor: string }) => {
    return new Uint8Array([37, 80, 68, 70]);
  });
  const armar = (cambios: object = {}) =>
    crearServicioDescargaCv({
      repo,
      foto: { leer: leerFoto },
      pagos: crearPagos({ AMBIENTE: "local" }),
      pdf: { generar },
      hayPagosDePrueba: true,
      ...cambios,
    });
  return {
    cv: { ...cvDePrueba, fotoRuta: foto, tieneFoto: foto !== null } as Cv,
    compras,
    repo,
    leerFoto,
    generar,
    armar,
    servicio: armar(),
    cambiarFoto: () => {
      bytes = new Uint8Array([9, 9]);
    },
  };
}

describe("comprar el CV (RF-13, RN-02)", () => {
  it("abre el cobro y no da nada por pagado", async () => {
    const { servicio, cv } = escenario();
    expect(await servicio.estado(cv)).toEqual({ tipo: "por_pagar", centavos: 4900, dias: 30 });
    expect(await servicio.comprar(cv, 4900)).toEqual({
      tipo: "a_pagar",
      url: "/candidato/cv/pago-de-prueba/compra-1",
    });
    expect(await servicio.estado(cv)).toEqual({ tipo: "en_proceso", compraId: "compra-1" });
    await expect(servicio.archivo("compra-1")).rejects.toBeInstanceOf(NoEncontrado);
  });

  it("con el pago confirmado, la descarga; si cambia el CV, la versión nueva se paga", async () => {
    const { servicio, cv } = escenario();
    await servicio.comprar(cv, 4900);
    await servicio.simularPago("compra-1", "pagada");
    expect(await servicio.estado(cv)).toMatchObject({ tipo: "lista", compraId: "compra-1" });
    for (const cambio of [{ diseno: "moderno" as const }, { resumen: "Otro texto" }]) {
      expect(await servicio.estado({ ...cv, ...cambio })).toMatchObject({ tipo: "por_pagar" });
    }
    // Lo que no sale en el CV no cuenta como cambio.
    expect(await servicio.estado({ ...cv, visible: false, trasladoMin: 60 })).toMatchObject({
      tipo: "lista",
    });
  });

  it("cambiar la foto también es otra versión", async () => {
    const { servicio, cv, cambiarFoto } = escenario({ foto: "ana/foto.webp" });
    await servicio.comprar(cv, 4900);
    await servicio.simularPago("compra-1", "pagada");
    expect((await servicio.estado(cv)).tipo).toBe("lista");
    cambiarFoto();
    expect((await servicio.estado(cv)).tipo).toBe("por_pagar");
  });

  it("sin compras, Mi CV no baja la foto otra vez", async () => {
    const { servicio, cv, leerFoto } = escenario({ foto: "ana/foto.webp" });
    await servicio.estado(cv);
    expect(leerFoto).not.toHaveBeenCalled();
  });

  it("una rechazada se puede volver a comprar", async () => {
    const { servicio, cv } = escenario();
    await servicio.comprar(cv, 4900);
    await servicio.simularPago("compra-1", "rechazada");
    expect((await servicio.estado(cv)).tipo).toBe("por_pagar");
    expect(await servicio.comprar(cv, 4900)).toMatchObject({ tipo: "a_pagar" });
  });

  it("si el precio cambió, avisa y no compra", async () => {
    const { servicio, cv, compras } = escenario({ precio: 5900 });
    expect(await servicio.comprar(cv, 4900)).toEqual({ tipo: "precio_cambio" });
    expect(compras).toHaveLength(0);
  });

  it("sin costo, queda lista sin pasar por la pasarela", async () => {
    const { servicio, cv } = escenario({ precio: 0 });
    expect(await servicio.comprar(cv, 0)).toEqual({ tipo: "lista", compraId: "compra-1" });
  });

  it("con el CV incompleto no se compra", async () => {
    const { servicio, cv, repo } = escenario();
    expect(await servicio.comprar({ ...cv, formaciones: [] }, 4900)).toEqual({
      tipo: "cv_incompleto",
    });
    expect(repo.comprar).not.toHaveBeenCalled();
  });

  it("regresa a pagar la que quedó en proceso; una ya pagada va a su página", async () => {
    const { servicio, cv } = escenario();
    await servicio.comprar(cv, 4900);
    expect((await servicio.seguirPagando("compra-1")).url).toContain("pago-de-prueba");
    await servicio.simularPago("compra-1", "pagada");
    expect((await servicio.seguirPagando("compra-1")).url).toBe("/candidato/cv/compras/compra-1");
    await expect(servicio.seguirPagando("ajena")).rejects.toBeInstanceOf(NoEncontrado);
  });
});

describe("el archivo", () => {
  it("sale de lo que compró, con su foto y sin marca de agua", async () => {
    const { servicio, cv, generar } = escenario({ foto: "ana/foto.webp" });
    await servicio.comprar(cv, 4900);
    await servicio.simularPago("compra-1", "pagada");
    expect((await servicio.archivo("compra-1")).nombre).toBe("CV Ana Lopez.pdf");
    const documento = generar.mock.calls[0]?.[0];
    expect(documento).toMatchObject({ titulo: "CV de Ana López", autor: "Ana López" });
    expect(documento?.html).toContain('src="data:image/webp;base64,AQID"');
    expect(documento?.html).not.toContain("Vista previa");
  });

  it("vencida ya no se descarga", async () => {
    const { servicio, cv, compras } = escenario();
    await servicio.comprar(cv, 4900);
    await servicio.simularPago("compra-1", "pagada");
    Object.assign(compras[0] ?? {}, { vigenteHasta: AYER });
    await expect(servicio.archivo("compra-1")).rejects.toBeInstanceOf(NoEncontrado);
    expect((await servicio.estado(cv)).tipo).toBe("por_pagar");
  });

  it.each([
    [{ estado: "pendiente", vigenteHasta: null }, "en_proceso"],
    [{ estado: "rechazada", vigenteHasta: null }, "rechazada"],
    [{ estado: "pagada", vigenteHasta: EN_10_DIAS }, "lista"],
    [{ estado: "pagada", vigenteHasta: AYER }, "vencida"],
  ] as const)("%o es %s", (datos, momento) => {
    expect(momentoDeCompra(datos as unknown as CompraDeCv)).toBe(momento);
  });
});

describe("staging y producción, sin pasarela", () => {
  it.each(["staging", "produccion", undefined])("en %s no hay simuladores", (AMBIENTE) => {
    expect(crearPagos({ AMBIENTE })).toBeNull();
    expect(crearGeneradorPdf({ AMBIENTE })).toBeNull();
  });

  it("no cobra, no enseña precio y no deja simular un pago", async () => {
    const { cv, repo, armar } = escenario();
    const servicio = armar({ pagos: null, pdf: null, hayPagosDePrueba: false });
    expect(await servicio.estado(cv)).toEqual({ tipo: "apagada" });
    expect(await servicio.comprar(cv, 4900)).toEqual({ tipo: "apagada" });
    await expect(servicio.simularPago("compra-1", "pagada")).rejects.toBeInstanceOf(NoEncontrado);
    await expect(servicio.pagoDePrueba("compra-1")).rejects.toBeInstanceOf(NoEncontrado);
    expect(repo.comprar).not.toHaveBeenCalled();
    expect(repo.simularPago).not.toHaveBeenCalled();
    expect(repo.precio).not.toHaveBeenCalled();
  });

  it("con pasarela pero sin PDF tampoco cobra: no habría qué entregar", async () => {
    const { cv, armar } = escenario();
    expect(await armar({ pdf: null }).comprar(cv, 4900)).toEqual({ tipo: "apagada" });
  });
});
