import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const raiz = new URL("../../../../../../", import.meta.url);
const leer = (ruta: string) => readFileSync(new URL(ruta, raiz), "utf8");

const carpeta = "supabase/migrations/";
const migraciones = readdirSync(new URL(carpeta, raiz))
  .sort()
  .map((archivo) => leer(carpeta + archivo).replace(/--.*$/gm, ""))
  .join("\n");
const documento = leer("docs/DATOS-PERSONALES.md");

const todos = (patron: RegExp) =>
  [...migraciones.matchAll(patron)].map((m) => [m[1] ?? "", m[2] ?? ""]);

/** Las tablas que quedan después de aplicar todas las migraciones. */
function tablas(): string[] {
  const vivas = new Set(
    todos(/create table (?:if not exists )?public\.(\w+)/gi).map(([nombre = ""]) => nombre),
  );
  for (const [antes = "", despues = ""] of todos(
    /alter table (?:if exists )?public\.(\w+) rename to (\w+)/gi,
  )) {
    if (vivas.delete(antes)) vivas.add(despues);
  }
  for (const [nombre = ""] of todos(/drop table (?:if exists )?public\.(\w+)/gi)) {
    vivas.delete(nombre);
  }
  return [...vivas].sort();
}

function almacenes(): string[] {
  return [
    ...new Set(
      todos(/insert into storage\.buckets[^;]*?values\s*([^;]*);/gi).flatMap(([valores = ""]) =>
        [...valores.matchAll(/\(\s*'([\w-]+)'/g)].map((m) => m[1] ?? ""),
      ),
    ),
  ].sort();
}

// ¿Falló al crear una tabla? Anota en el documento qué guarda, quién lo ve y cuándo se borra.
describe("docs/DATOS-PERSONALES.md", () => {
  it("nombra cada tabla", () => {
    expect(tablas().length).toBeGreaterThan(50);
    expect(tablas().filter((t) => !documento.includes(`\`${t}\``))).toEqual([]);
  });

  it("nombra cada almacén de archivos", () => {
    expect(almacenes()).toContain("identificaciones");
    expect(almacenes().filter((a) => !documento.includes(`\`${a}\``))).toEqual([]);
  });

  it("no nombra claves de config que ya no existen", () => {
    const claves = [...documento.matchAll(/`(limpieza\.\w+)`/g)].map((m) => m[1] ?? "");
    expect(claves.length).toBeGreaterThan(5);
    expect(claves.filter((c) => !migraciones.includes(`'${c}'`))).toEqual([]);
  });
});
