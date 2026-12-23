import { afterEach, describe, expect, it, vi } from "vitest";
import type { Envio } from "../../../nucleo/correo";
import type { CorreoTomado } from "../repositorios/correo-outbox";
import { vaciarCorreos } from "./correos";

const bueno: CorreoTomado = {
  id: "c1",
  tipo: "acceso_solicitado",
  correo: "duena@prueba.test",
  datos: { empresa: "Clínica", persona: "Ana", recordatorio: false },
  baja: null,
};

function preparar(cola: CorreoTomado[], envios: Envio[]) {
  const repositorio = {
    tomar: vi.fn(async () => cola),
    enviado: vi.fn(async () => {}),
    fallido: vi.fn(async () => {}),
  };
  const enviar = vi.fn(async () => envios.shift() ?? { ok: true as const, proveedorId: "p" });
  return { repositorio, correo: { urlApp: "https://app.prueba.test", enviar } };
}

describe("vaciarCorreos", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sigue con los demás si uno falla, y no escribe el correo en el registro", async () => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    const { repositorio, correo } = preparar(
      [bueno, { ...bueno, id: "c2" }],
      [{ ok: false, error: "http_500", definitivo: false }],
    );
    expect(await vaciarCorreos(repositorio, correo)).toEqual({ enviados: 1, fallidos: 1 });
    expect(repositorio.fallido).toHaveBeenCalledWith("c1", "http_500", false);
    expect(repositorio.enviado).toHaveBeenCalledWith("c2", "p");
    expect(JSON.stringify(registro.mock.calls)).not.toContain("duena@prueba.test");
  });

  it("pone el enlace de baja en el cuerpo y en el encabezado", async () => {
    const { repositorio, correo } = preparar([{ ...bueno, baja: "llave" }, bueno], []);
    await vaciarCorreos(repositorio, correo);
    const url = "https://app.prueba.test/avisos/baja/llave";
    expect(correo.enviar).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ urlBaja: url, texto: expect.stringContaining(url) }),
    );
    expect(correo.enviar).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ urlBaja: undefined }),
    );
  });

  it("descarta el que no se puede armar o no tiene destino, sin enviarlo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { repositorio, correo } = preparar(
      [
        { ...bueno, datos: {} },
        { ...bueno, correo: null },
      ],
      [],
    );
    await vaciarCorreos(repositorio, correo);
    expect(correo.enviar).not.toHaveBeenCalled();
    expect(repositorio.fallido).toHaveBeenCalledTimes(2);
    expect(repositorio.fallido).toHaveBeenCalledWith("c1", "datos_incompletos", true);
  });
});
