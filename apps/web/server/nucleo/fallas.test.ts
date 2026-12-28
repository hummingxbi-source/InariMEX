import { describe, expect, it, vi } from "vitest";
import { conFallas, lugarDe, textoDeFalla } from "./fallas";
import { protegerRegistros } from "./registro";

const consola = () => {
  const c = { debug: vi.fn(), error: vi.fn(), info: vi.fn(), log: vi.fn(), warn: vi.fn() };
  protegerRegistros(c);
  return c;
};

describe("textoDeFalla", () => {
  it.each([
    [
      ["vacantes_fallo", { operacion: "listar", codigo: "PGRST116" }],
      "vacantes_fallo · listar · PGRST116",
    ],
    [
      ["error_inesperado", { error: "TypeError", mensaje: "x is undefined", pila: "at a" }],
      "error_inesperado · TypeError · x is undefined",
    ],
    [
      ["correo_fallo", { id: "7", tipo: "entrevista", error: "sin_respuesta" }],
      "correo_fallo · entrevista · sin_respuesta",
    ],
    [["No existe e1000000-0000-4000-8000-000000000012"], "No existe [id]"],
    [['invalid input syntax: "Ana Pérez"'], 'invalid input syntax: "…"'],
    [["x", { otra: "Ana Pérez" }, null], "x"],
  ])("%j", (partes, esperado) => {
    expect(textoDeFalla(partes)).toBe(esperado);
  });
});

describe("lugarDe", () => {
  it.each([
    [
      "/candidato/vacantes/e1000000-0000-4000-8000-000000000012.data?x=ana",
      "/candidato/vacantes/:id",
    ],
    ["/avisos/baja/a8f0Zk", "/avisos/baja/:id"],
    ["/invitacion/abcdefghijklmnopqrstuvwxyzabcdef", "/invitacion/:id"],
    ["/admin/lista-69b", "/admin/lista-69b"],
    ["/", "/"],
  ])("%s", (ruta, esperado) => {
    expect(lugarDe(`https://x.test${ruta}`)).toBe(esperado);
  });
});

describe("conFallas", () => {
  it("no anota lo que se rechazó a propósito, ni lo que falla por una sesión cerrada", async () => {
    const anotar = vi.fn(async () => {});
    const c = consola();
    const otroSitio = new Error(
      "The `request.url` origin does not match `origin` header from a forwarded action request.",
    );
    conFallas("/empresa", anotar, vi.fn(), () => {
      c.error("ruta_fallo", otroSitio);
      c.error("exportar", "Prohibido");
    });
    conFallas("/candidato", anotar, vi.fn(), () => {
      c.error("candidato_repositorio_fallo", { operacion: "obtener_cv", codigo: "PT401" });
      c.error("ruta_fallo", new Error("Falló obtener_cv"));
    });
    expect(anotar).not.toHaveBeenCalled();
    // En la siguiente petición, esa misma falla sí cuenta.
    conFallas("/candidato", anotar, vi.fn(), () => c.error("ruta_fallo", new Error("Falló")));
    expect(anotar).toHaveBeenCalledOnce();
  });

  it("anota cada error una vez, ya sin datos personales, y no los avisos", async () => {
    const anotar = vi.fn(async () => {});
    const c = consola();
    const esperar = vi.fn();
    await conFallas("/empresa", anotar, esperar, async () => {
      await Promise.resolve();
      c.error("fallo", new Error("no existe ana@correo.test"));
      c.error("fallo", new Error("no existe ana@correo.test"));
      c.warn("aviso");
    });
    expect(anotar).toHaveBeenCalledExactlyOnceWith(
      "/empresa",
      "fallo · Error · no existe [correo]",
    );
    expect(esperar).toHaveBeenCalledOnce();
  });

  it("dos peticiones a la vez no se mezclan", async () => {
    const anotar = vi.fn(async () => {});
    const c = consola();
    const una = (donde: string) =>
      conFallas(
        donde,
        anotar,
        () => {},
        async () => {
          await new Promise((listo) => setTimeout(listo, 1));
          c.error("fallo");
        },
      );
    await Promise.all([una("/a"), una("/b")]);
    expect(anotar.mock.calls).toEqual([
      ["/a", "fallo"],
      ["/b", "fallo"],
    ]);
  });

  it("una petición anota 5 como máximo", () => {
    const anotar = vi.fn(async () => {});
    const c = consola();
    conFallas(
      "/a",
      anotar,
      () => {},
      () => {
        for (let i = 0; i < 9; i++) c.error(`fallo ${i}`);
      },
    );
    expect(anotar).toHaveBeenCalledTimes(5);
  });

  it("si anotar falla, no se cicla ni tira la petición", async () => {
    const c = consola();
    const anotar = vi.fn(async () => {
      c.error("otra falla");
      throw new Error("sin base");
    });
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const pendientes: Promise<unknown>[] = [];
    conFallas(
      "/a",
      anotar,
      (p) => pendientes.push(p),
      () => c.error("fallo"),
    );
    await expect(Promise.all(pendientes)).resolves.toBeDefined();
    expect(anotar).toHaveBeenCalledOnce();
    expect(aviso).toHaveBeenCalledWith("falla_sin_anotar");
    aviso.mockRestore();
  });

  it("fuera de una petición no anota", () => {
    expect(() => consola().error("fallo")).not.toThrow();
  });
});
