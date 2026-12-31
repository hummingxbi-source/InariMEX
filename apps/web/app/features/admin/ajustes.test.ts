import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { GRUPOS_DE_AJUSTES, nombreDeAjuste } from "./ajustes";

it("cada ajuste de la base tiene su texto en la pantalla", () => {
  const sql = readFileSync(
    new URL(
      "../../../../../supabase/migrations/20261229090000_ajustes_del_panel.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const deLaBase = [...sql.matchAll(/^ {4}\('([a-z_.]+)', [\d.]+, /gm)].map(([, clave]) => clave);
  expect(deLaBase.length).toBeGreaterThan(0);
  const conTexto = GRUPOS_DE_AJUSTES.flatMap(({ ajustes }) => Object.keys(ajustes));
  expect(conTexto.sort()).toEqual(deLaBase.sort());
});

it("la bitácora usa su nombre, o la clave si no tiene", () => {
  expect(nombreDeAjuste("reportes.por_dia")).toBe("Reportes por día");
  expect(nombreDeAjuste("limpieza.dias_video")).toBe("limpieza.dias_video");
  expect(nombreDeAjuste(null)).toBeNull();
});
