import { afterEach, expect, it, vi } from "vitest";
import { entornoDePrueba } from "../../../nucleo/pruebas/apoyo";
import { crearRepositorioAuth } from "./auth";

afterEach(() => vi.unstubAllGlobals());

// Supabase contesta "user_banned" aunque la contraseña esté mal.
it.each(["invalid_credentials", "user_banned"])(
  "%s se ve como una contraseña equivocada",
  async (codigo) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ code: 400, error_code: codigo, msg: "x" }, { status: 400 }),
      ),
    );
    const repo = crearRepositorioAuth(entornoDePrueba);
    expect(await repo.entrarConContrasena("ana@correo.test", "x")).toEqual({
      ok: false,
      motivo: "credenciales",
    });
  },
);

it("una contraseña filtrada no llega a Supabase, ni gasta el enlace para restablecerla", async () => {
  const pedir = vi.fn(
    async (_url: string) =>
      // "password", con el resto de su huella.
      new Response("1E4C9B93F3F0682250B6CF8331B7EE68FD8:52256179"),
  );
  vi.stubGlobal("fetch", pedir);
  const repo = crearRepositorioAuth(entornoDePrueba);
  const debil = { ok: false, motivo: "contrasena_debil" };
  expect(await repo.restablecerContrasena("enlace-del-correo", "password")).toEqual(debil);
  expect(await repo.cambiarContrasena("ana@correo.test", "actual", "password")).toEqual(debil);
  expect(
    await repo.registrarCuenta({
      correo: "ana@correo.test",
      contrasena: "password",
      rol: "candidato",
      nombre: "Ana",
      consentimientos: {
        aviso_privacidad: "2026-12-08",
        terminos: "2026-12-08",
        mayoria_de_edad: "2026-12-08",
      },
      urlDeRegreso: "https://app.inarimex.test/confirmar",
    }),
  ).toEqual(debil);
  const sitios = pedir.mock.calls.map(([url]) => new URL(url).host);
  expect(sitios).toEqual(Array(3).fill("api.pwnedpasswords.com"));
});
