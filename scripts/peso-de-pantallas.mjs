// Peso del JavaScript con el que abre cada pantalla (RNF-11: menos de 170 KB comprimido).
// Uso: pnpm build && pnpm peso   ·   pnpm peso --todas enseña la lista completa.
//
// Suma lo que el navegador baja para abrir la dirección directo: la entrada, la raíz, los marcos y la
// pantalla, con todo lo que importan. No cuenta lo que se pide después con `import()`.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const TOPE_KB = 170;
const CLIENTE = fileURLToPath(new URL("../apps/web/build/client", import.meta.url));

function leerManifiesto() {
  let archivos = [];
  try {
    archivos = readdirSync(join(CLIENTE, "assets")).filter((a) => /^manifest-.*\.js$/.test(a));
  } catch {
    // Sin build: se avisa abajo.
  }
  if (archivos.length !== 1) throw new Error("No encontré el build. Corre antes: pnpm build");
  const texto = readFileSync(join(CLIENTE, "assets", archivos[0]), "utf8");
  return JSON.parse(texto.slice(texto.indexOf("{"), texto.lastIndexOf("}") + 1));
}

const pesos = new Map();
function peso(url) {
  if (!pesos.has(url)) {
    pesos.set(url, gzipSync(readFileSync(join(CLIENTE, url)), { level: 6 }).length);
  }
  return pesos.get(url);
}

function pantallas({ entry, routes }) {
  return Object.values(routes).flatMap((ruta) => {
    // Los marcos se miden con sus pantallas; las rutas sin pantalla (descargas) no cargan nada.
    const esMarco = Object.values(routes).some((r) => r.parentId === ruta.id);
    if (esMarco || !ruta.hasDefaultExport) return [];
    const urls = new Set([entry.module, ...entry.imports]);
    const camino = [];
    for (let r = ruta; r; r = routes[r.parentId]) {
      for (const url of [r.module, ...(r.imports ?? [])]) urls.add(url);
      if (r.path) camino.unshift(r.path);
    }
    const bytes = [...urls].reduce((suma, url) => suma + peso(url), 0);
    return [{ direccion: `/${camino.join("/")}`, kb: bytes / 1024, urls }];
  });
}

const kb = (n) => `${n.toFixed(0).padStart(4)} KB`;

try {
  const lista = pantallas(leerManifiesto()).sort((a, b) => b.kb - a.kb);
  if (lista.length < 20)
    throw new Error(`Solo encontré ${lista.length} pantallas; revisa este script`);
  const pasadas = lista.filter((p) => p.kb >= TOPE_KB);
  for (const p of process.argv.includes("--todas") ? lista : lista.slice(0, 5)) {
    console.log(`${kb(p.kb)}  ${p.direccion}`);
  }
  if (pasadas.length > 0) {
    for (const p of pasadas) {
      const pesados = [...p.urls].sort((a, b) => peso(b) - peso(a)).slice(0, 4);
      console.error(
        `\n${p.direccion} pesa ${kb(p.kb).trim()}; el tope es ${TOPE_KB}. Lo más pesado:`,
      );
      for (const url of pesados) console.error(`  ${kb(peso(url) / 1024)}  ${url}`);
    }
    console.error("\nCarga lo pesado solo cuando se use, con import() o lazy().");
    process.exitCode = 1;
  } else {
    console.log(`Las ${lista.length} pantallas pesan menos de ${TOPE_KB} KB.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
