import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Lo que una pantalla usa de `server/` viaja completo al navegador: React Router solo quita lo que
// usan `loader`, `action` y `headers`. En /entrar, un solo texto metía 65 KB de más (D-115).
//
// ¿Falló con tu pantalla? Calcula el valor en el loader o la action y mándalo como dato, o pasa la
// constante a `packages/esquemas`. Los tipos (`import type`) no pesan y sí se pueden usar.

const APP = __dirname;

/** Lo que se queda en el servidor. Todo lo demás que exporte la ruta llega al navegador. */
const SOLO_SERVIDOR = new Set(["loader", "action", "headers", "middleware"]);

/** Ya estaba y es de B: tiene el pedido en DECISIONES.md. No agregues más. */
const PENDIENTES = new Set(["routes/empresa/postulantes.tsx: PESTANAS"]);

/** Nombres que el código del navegador toma de `server/` o de un archivo `.server`. */
function delServidor(codigo: string): string[] {
  const archivo = ts.createSourceFile("pantalla.tsx", codigo, ts.ScriptTarget.Latest, true);
  const importados = new Set<string>();
  const locales = new Map<string, ts.Node>();
  const raices: ts.Node[] = [];

  for (const s of archivo.statements) {
    if (ts.isImportDeclaration(s)) {
      const origen = ts.isStringLiteral(s.moduleSpecifier) ? s.moduleSpecifier.text : "";
      const esServidor = /(^|\/)server(\/|$)|\.server$/.test(origen);
      const clausula = s.importClause;
      if (!esServidor || !clausula || clausula.isTypeOnly) continue;
      if (clausula.name) importados.add(clausula.name.text);
      const nombres = clausula.namedBindings;
      if (nombres && ts.isNamespaceImport(nombres)) importados.add(nombres.name.text);
      if (nombres && ts.isNamedImports(nombres)) {
        for (const e of nombres.elements) if (!e.isTypeOnly) importados.add(e.name.text);
      }
      continue;
    }
    const exportado =
      ts.canHaveModifiers(s) &&
      ts.getModifiers(s)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const anotar = (nombre: string | undefined, nodo: ts.Node) => {
      if (nombre) locales.set(nombre, nodo);
      if (exportado && !SOLO_SERVIDOR.has(nombre ?? "")) raices.push(nodo);
    };
    if (ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s)) anotar(s.name?.text, s);
    else if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        anotar(ts.isIdentifier(d.name) ? d.name.text : undefined, d);
      }
    } else if (!ts.isTypeAliasDeclaration(s) && !ts.isInterfaceDeclaration(s)) raices.push(s);
  }

  const usados = new Set<string>();
  const vistos = new Set<ts.Node>();
  const visitar = (n: ts.Node) => {
    if (ts.isTypeNode(n)) return;
    const esPropiedad =
      (ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) ||
      (ts.isPropertyAssignment(n.parent) && n.parent.name === n) ||
      ts.isJsxAttribute(n.parent);
    if (ts.isIdentifier(n) && !esPropiedad) {
      if (importados.has(n.text)) usados.add(n.text);
      const local = locales.get(n.text);
      if (local && !vistos.has(local)) {
        vistos.add(local);
        visitar(local);
      }
    }
    ts.forEachChild(n, visitar);
  };
  for (const raiz of raices) visitar(raiz);
  return [...usados].sort();
}

const pantallas = readdirSync(APP, { recursive: true, encoding: "utf8" })
  .map((ruta) => ruta.replaceAll("\\", "/"))
  // entry.server corre en el Worker.
  .filter((ruta) => /\.tsx?$/.test(ruta) && !/\.(test|server)\./.test(ruta));
const encontrados = pantallas.flatMap((ruta) =>
  delServidor(readFileSync(join(APP, ruta), "utf8")).map((nombre) => `${ruta}: ${nombre}`),
);

describe("el código del servidor no llega al navegador", () => {
  it("ninguna pantalla usa algo de server/ fuera de loader y action", () => {
    expect(encontrados.filter((e) => !PENDIENTES.has(e))).toEqual([]);
  });

  it("la lista de pendientes solo tiene lo que sigue pasando", () => {
    expect([...PENDIENTES].filter((p) => !encontrados.includes(p))).toEqual([]);
  });

  const traer = 'import { TEXTO, type Tipo } from "../../server/nucleo";\n';
  it.each([
    ["en la pantalla", `${traer}export default function P() { return TEXTO.a; }`],
    ["en meta", `${traer}export function meta() { return [{ title: TEXTO }]; }`],
    [
      "por medio de una función",
      `${traer}const leer = () => TEXTO;\nexport default function P() { return leer(); }`,
    ],
    [
      "de un archivo .server",
      'import { TEXTO } from "./acceso.server";\nexport default function P() { return TEXTO; }',
    ],
  ])("lo reconoce %s", (_, codigo) => {
    expect(delServidor(codigo)).toEqual(["TEXTO"]);
  });

  it.each([
    ["en el loader", `${traer}export async function loader() { return TEXTO; }`],
    [
      "en una función que solo usa el loader",
      `${traer}const leer = () => TEXTO;\nexport const loader = () => leer();`,
    ],
    ["como tipo", `${traer}export default function P(p: { t: Tipo }) { return p.t; }`],
    ["como nombre de otra cosa", `${traer}export default function P(p) { return p.TEXTO; }`],
  ])("lo permite %s", (_, codigo) => {
    expect(delServidor(codigo)).toEqual([]);
  });
});
