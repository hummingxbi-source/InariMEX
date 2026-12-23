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
