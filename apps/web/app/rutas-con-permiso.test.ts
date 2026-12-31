import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// ARQUITECTURA 9.2 y 9.4: todo loader y action comprueba el permiso antes de tocar datos, y toda
// action comprueba que la petición venga de nuestra app. Esta prueba lee el código de las rutas; no
// sabe si la regla elegida es la correcta: eso lo revisan las pruebas de cada parte y RLS.
//
// ¿Falló con tu ruta nueva? Casi siempre falta `await entrarComoCandidato/Empresa/Admin(request, env)`
// al inicio. Si de verdad debe abrirse sin cuenta, agrégala a SIN_PERMISO con su motivo (revisa C).

const RUTAS = join(__dirname, "routes");

/** Las que comprueban el permiso. Cada una llama a `autorizar` (se revisa abajo). */
const ENTRADAS: Record<string, string> = {
  entrarComoCandidato: "candidato/acceso.server.ts",
  entrarComoEmpresa: "empresa/acceso.server.ts",
  entrarComoAdmin: "admin/acceso.server.ts",
  entrarAMiCuenta: "cuenta/acceso.server.ts",
};
const PERMISO = new Set(["autorizar", ...Object.keys(ENTRADAS)]);

/** Se abren sin cuenta a propósito. */
const SIN_PERMISO: Record<string, string> = {
  "inicio.tsx#loader": "Bienvenida: solo mira si ya hay sesión para mandar a su inicio",
  "(publico)/registro.tsx#loader": "Crear cuenta",
  "(publico)/registro.tsx#action": "Crear cuenta",
  "(publico)/confirmar.tsx#loader": "Enlace del correo",
  "(publico)/confirmar.tsx#action": "Enlace del correo",
  "(publico)/entrar.tsx#loader": "Iniciar sesión",
  "(publico)/entrar.tsx#action": "Iniciar sesión",
  "(publico)/entrar-codigo.tsx#loader": "Iniciar sesión con un código",
  "(publico)/entrar-codigo.tsx#action": "Iniciar sesión con un código",
  "(publico)/recuperar.tsx#loader": "Recuperar la contraseña",
  "(publico)/recuperar.tsx#action": "Recuperar la contraseña",
  "(publico)/restablecer.tsx#loader": "Contraseña nueva: el permiso es el enlace del correo",
  "(publico)/restablecer.tsx#action": "Contraseña nueva: el permiso es el enlace del correo",
  "(publico)/salir.ts#loader": "Cerrar sesión",
  "(publico)/salir.ts#action": "Cerrar sesión",
  "(publico)/vacantes-cerca.tsx#loader": "Vista previa sin cuenta (D-034, D-111)",
  "(publico)/empleos.tsx#loader": "Empleos sin cuenta: los datos de la vista previa (D-161)",
  "(publico)/sitemap.ts#loader": "Mapa para buscadores: solo sectores y municipios (D-161)",
  "(publico)/robots.ts#loader": "Reglas para buscadores: no toca datos (D-161)",
  "avisos/baja.tsx#loader": "Baja de correos: el permiso es la llave del enlace",
  "avisos/baja.tsx#action": "Baja de correos: el permiso es la llave del enlace",
  "empresa/mapa.ts#loader": "Mosaicos del mapa: no toca datos (D-074)",
  "admin/exportar-lista.ts#loader": "Solo manda a /admin/exportar; la descarga es la action",
  "cuenta/datos-archivo.ts#loader": "Solo manda a /cuenta/datos; la descarga es la action",
  "api/correos.ts#action": "Webhook de Resend: el permiso es su firma",
  "api/medicion.ts#action": "Velocidad y errores: también se mide a quien no tiene cuenta",
  "api/salud.ts#loader": "Revisión de vida",
  "api/salud-completa.ts#loader": "Vigilar la app desde fuera: solo contesta sí o no (D-174)",
  "video/simulador.ts#loader": "Solo en local: hace de Cloudflare Stream",
  "video/simulador.ts#action": "Solo en local: hace de Cloudflare Stream",
  "dev/ui.tsx#loader": "Solo en desarrollo",
};

/** No comprueban el origen a propósito. */
const SIN_ORIGEN: Record<string, string> = {
  "avisos/baja.tsx#action": "Gmail y Outlook mandan el POST desde sus servidores (RFC 8058)",
  "api/correos.ts#action": "Lo manda Resend desde sus servidores, con firma",
};

/** Lo que toca datos: servicios de los dominios y clientes de Supabase. */
const TOCA_DATOS = /^(servicioDe|repositorioDe|clienteDe)/;

type Llamada = { nombre: string; en: number };
type Funcion = { llamadas: Llamada[] };

function llamadasDe(nodo: ts.Node): Llamada[] {
  const llamadas: Llamada[] = [];
  const visitar = (n: ts.Node) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      llamadas.push({ nombre: n.expression.text, en: n.getStart() });
    }
    ts.forEachChild(n, visitar);
  };
  visitar(nodo);
  return llamadas.sort((a, b) => a.en - b.en);
}

/** Los `loader` y `action` que exporta un archivo, escritos como función, constante o reexportados. */
function funcionesDeRuta(codigo: string): Record<string, Funcion> {
  const archivo = ts.createSourceFile("ruta.tsx", codigo, ts.ScriptTarget.Latest, true);
  const encontradas: Record<string, Funcion> = {};
  const locales = new Map<string, ts.Node>();
  const esDeRuta = (nombre: string) => nombre === "loader" || nombre === "action";

  for (const s of archivo.statements) {
    if (ts.isFunctionDeclaration(s) && s.name) locales.set(s.name.text, s);
    if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer) locales.set(d.name.text, d.initializer);
      }
    }
  }
  /** Sus llamadas y, si usa una función del mismo archivo, también las de esa función. */
  const conAyudantes = (nodo: ts.Node, vistos: Set<string>): Llamada[] =>
    llamadasDe(nodo).flatMap((l) => {
      const ayudante = locales.get(l.nombre);
      if (!ayudante || vistos.has(l.nombre)) return [l];
      const dentro = conAyudantes(ayudante, new Set([...vistos, l.nombre]));
      return [l, ...dentro.map((d) => ({ nombre: d.nombre, en: l.en }))];
    });
  const agregar = (nombre: string, nodo: ts.Node | undefined) => {
    encontradas[nombre] = { llamadas: nodo ? conAyudantes(nodo, new Set([nombre])) : [] };
  };

  for (const s of archivo.statements) {
    const exportado =
      ts.canHaveModifiers(s) &&
      ts.getModifiers(s)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (exportado && ts.isFunctionDeclaration(s) && s.name && esDeRuta(s.name.text)) {
      agregar(s.name.text, s);
    }
    if (exportado && ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && esDeRuta(d.name.text)) agregar(d.name.text, d.initializer);
      }
    }
    if (ts.isExportDeclaration(s) && s.exportClause && ts.isNamedExports(s.exportClause)) {
      for (const e of s.exportClause.elements) {
        if (!esDeRuta(e.name.text)) continue;
        // De otro archivo no se puede leer aquí: cuenta como si no comprobara nada.
        agregar(
          e.name.text,
          s.moduleSpecifier ? undefined : locales.get((e.propertyName ?? e.name).text),
        );
      }
    }
  }
  return encontradas;
}

/** Qué le falta a un loader o action; null si está bien. */
function falta(clave: string, { llamadas }: Funcion): string | null {
  const primera = (sirve: (nombre: string) => boolean) => llamadas.find((l) => sirve(l.nombre))?.en;
  const permiso = primera((n) => PERMISO.has(n));
  const datos = primera((n) => TOCA_DATOS.test(n));

  if (!(clave in SIN_PERMISO)) {
    if (permiso === undefined) return `${clave}: no comprueba el permiso`;
    if (datos !== undefined && datos < permiso) {
      return `${clave}: toca datos antes de comprobar el permiso`;
    }
  }
  if (clave.endsWith("#action") && !(clave in SIN_ORIGEN)) {
    const origen = primera((n) => n === "verificarOrigen");
    if (origen === undefined) return `${clave}: no llama a verificarOrigen`;
    if (datos !== undefined && datos < origen) {
      return `${clave}: toca datos antes de verificarOrigen`;
    }
  }
  return null;
}

const revisar = (ruta: string, codigo: string) =>
  Object.entries(funcionesDeRuta(codigo)).flatMap(
    ([nombre, f]) => falta(`${ruta}#${nombre}`, f) ?? [],
  );

const archivos = readdirSync(RUTAS, { recursive: true, encoding: "utf8" })
  .map((ruta) => ruta.replaceAll("\\", "/"))
  .filter((ruta) => /\.tsx?$/.test(ruta) && !/\.(test|server)\./.test(ruta));
const leer = (ruta: string) => readFileSync(join(RUTAS, ruta), "utf8");

describe("toda ruta comprueba el permiso antes de tocar datos", () => {
  it("las de las tres partes", () => {
    expect(archivos.flatMap((ruta) => revisar(ruta, leer(ruta)))).toEqual([]);
  });

  it("encuentra las rutas de todas las partes", () => {
    for (const parte of ["candidato/", "empresa/", "admin/", "avisos/"]) {
      const con = archivos.filter(
        (r) => r.startsWith(parte) && Object.keys(funcionesDeRuta(leer(r))).length > 0,
      );
      expect(con.length, parte).toBeGreaterThan(1);
    }
  });

  it("las entradas compartidas llaman a autorizar", () => {
    for (const [nombre, ruta] of Object.entries(ENTRADAS)) {
      const archivo = ts.createSourceFile(ruta, leer(ruta), ts.ScriptTarget.Latest, true);
      const entrada = archivo.statements.find(
        (s) => ts.isFunctionDeclaration(s) && s.name?.text === nombre,
      );
      const nombres = entrada ? llamadasDe(entrada).map((l) => l.nombre) : [];
      expect(nombres, nombre).toContain("autorizar");
    }
  });

  it("las listas de excepciones no guardan rutas que ya no existen", () => {
    const todas = new Set(
      archivos.flatMap((r) => Object.keys(funcionesDeRuta(leer(r))).map((n) => `${r}#${n}`)),
    );
    const excepciones = [...Object.keys(SIN_PERMISO), ...Object.keys(SIN_ORIGEN)];
    expect(excepciones.filter((clave) => !todas.has(clave))).toEqual([]);
  });
});

describe("la revisión reconoce los errores", () => {
  const revisarNueva = (codigo: string) => revisar("empresa/nueva.tsx", codigo);

  it.each([
    [
      "sin permiso",
      "export async function loader() { return servicioDeX(); }",
      "no comprueba el permiso",
    ],
    [
      "como constante",
      "export const loader = async () => servicioDeX();",
      "no comprueba el permiso",
    ],
    ["traída de otro archivo", 'export { loader } from "./otra";', "no comprueba el permiso"],
    [
      "exportada al final",
      "async function loader() { return servicioDeX(); }\nexport { loader };",
      "no comprueba el permiso",
    ],
    [
      "permiso solo en un comentario",
      "export async function loader() { /* entrarComoEmpresa(request, env) */ return 1; }",
      "no comprueba el permiso",
    ],
    [
      "permiso después de leer",
      "export async function loader() { await servicioDeX().leer(); await entrarComoEmpresa(r, e); }",
      "toca datos antes de comprobar el permiso",
    ],
    [
      "action sin origen",
      "export async function action() { await entrarComoEmpresa(r, e); }",
      "no llama a verificarOrigen",
    ],
    [
      "action que revisa el origen tarde",
      "export async function action() { await entrarComoEmpresa(r, e); await servicioDeX().guardar(); verificarOrigen(r); }",
      "toca datos antes de verificarOrigen",
    ],
  ])("%s", (_, codigo, error) => {
    expect(revisarNueva(codigo)).toEqual([expect.stringContaining(error)]);
  });

  it("el permiso del loader no le sirve a la action", () => {
    const codigo = `
      export async function loader() { await entrarComoEmpresa(r, e); }
      export async function action() { verificarOrigen(r); await servicioDeX().guardar(); }`;
    expect(revisarNueva(codigo)).toEqual(["empresa/nueva.tsx#action: no comprueba el permiso"]);
  });

  it("acepta el permiso dentro de una función del mismo archivo", () => {
    const codigo = `
      async function abrir(r, e) { return entrarComoEmpresa(r, e); }
      export async function loader() { await abrir(r, e); return servicioDeX().leer(); }`;
    expect(revisarNueva(codigo)).toEqual([]);
  });
});
