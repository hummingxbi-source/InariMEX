// Respaldo de los archivos de Storage (RNF-22). El respaldo de la base no los incluye: solo su lista.
//
//   pnpm respaldo:archivos copiar <carpeta>      copia lo nuevo y lo que cambió
//   pnpm respaldo:archivos comprobar <carpeta>   revisa que cada archivo esté completo
//   pnpm respaldo:archivos regresar <carpeta>    sube los que falten en Storage
//   pnpm respaldo:archivos ensayo                prueba los tres pasos en tu base local
//
// Usa SUPABASE_URL y SUPABASE_LLAVE_SERVICIO del entorno o, si no están, las de apps/web/.dev.vars
// (local). Pasos y cuidados: docs/operacion.md, sección 4.
//
// Privacidad: las identificaciones no se copian. Lo que ya no está en Storage sale de la copia a los
// 7 días, y al regresar solo vuelve lo que la base todavía usa: lo que alguien borró no revive.
import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const DIAS_DE_MARGEN = 7;
const POR_PAGINA = 100;
const EN_PARALELO = 6;

/** Qué renglón de la base usa cada archivo. Sin renglón, no se regresa. */
const LO_USA = {
  "fotos-candidatos": (ruta) => [["candidatos", { foto_path: ruta }]],
  "logos-empresas": (ruta) => [["organizaciones", { logo_path: ruta }]],
  "constancias-fiscales": (ruta) => [["organizacion_rfc", { constancia_path: ruta }]],
  facturas: (ruta) => [
    ["solicitudes_factura", { pdf_path: ruta }],
    ["solicitudes_factura", { xml_path: ruta }],
  ],
  evidencias: (ruta) => [["reportes", { id: ruta.split("/")[0] }]],
};

const local = existsSync(join(REPO, "apps/web/.dev.vars"))
  ? parseEnv(readFileSync(join(REPO, "apps/web/.dev.vars"), "utf8"))
  : {};
const delEntorno = process.env.SUPABASE_URL && process.env.SUPABASE_LLAVE_SERVICIO;
const { SUPABASE_URL, SUPABASE_LLAVE_SERVICIO: llave } = delEntorno ? process.env : local;
if (!SUPABASE_URL || !llave) salir("Faltan SUPABASE_URL y SUPABASE_LLAVE_SERVICIO.");
const esLocal = ["127.0.0.1", "localhost"].includes(new URL(SUPABASE_URL).hostname);

function salir(mensaje) {
  console.error(mensaje);
  process.exit(1);
}

async function pedir(metodo, ruta, { cuerpo, tipo = "application/json" } = {}) {
  const r = await fetch(new URL(ruta, SUPABASE_URL), {
    method: metodo,
    headers: {
      apikey: llave,
      Authorization: `Bearer ${llave}`,
      ...(cuerpo ? { "Content-Type": tipo } : {}),
    },
    ...(cuerpo ? { body: tipo === "application/json" ? JSON.stringify(cuerpo) : cuerpo } : {}),
  });
  // Sin la respuesta: puede traer datos personales, y esto se pega en el grupo.
  if (!r.ok) throw new Error(`${metodo} ${ruta.split("/").slice(0, 5).join("/")}: ${r.status}`);
  return r;
}

const direccion = (bucket, ruta) =>
  `/storage/v1/object/${bucket}/${ruta.split("/").map(encodeURIComponent).join("/")}`;
const clave = (a) => `${a.bucket}/${a.ruta}`;
const huella = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Todos los archivos de un bucket, entrando a sus carpetas. */
async function listar(bucket, prefijo = "") {
  const archivos = [];
  for (let desde = 0; ; desde += POR_PAGINA) {
    const r = await pedir("POST", `/storage/v1/object/list/${bucket}`, {
      cuerpo: {
        prefix: prefijo,
        limit: POR_PAGINA,
        offset: desde,
        sortBy: { column: "name", order: "asc" },
      },
    });
    const pagina = await r.json();
    for (const x of pagina) {
      const ruta = prefijo ? `${prefijo}/${x.name}` : x.name;
      // Una carpeta no trae id.
      if (x.id === null) archivos.push(...(await listar(bucket, ruta)));
      else
        archivos.push({
          bucket,
          ruta,
          version: `${x.updated_at} ${x.metadata?.eTag ?? ""}`,
          tipo: x.metadata?.mimetype ?? "application/octet-stream",
        });
    }
    if (pagina.length < POR_PAGINA) return archivos;
  }
}

async function enTandas(lista, hacer) {
  for (let i = 0; i < lista.length; i += EN_PARALELO) {
    await Promise.all(lista.slice(i, i + EN_PARALELO).map(hacer));
  }
}

/** La carpeta de la copia, siempre fuera del repositorio: es público y esto son datos personales. */
function abrir(carpeta) {
  if (!carpeta) salir("Escribe la carpeta de la copia.");
  const base = resolve(process.env.INIT_CWD ?? process.cwd(), carpeta);
  const desdeElRepo = relative(REPO, base);
  if (!desdeElRepo.startsWith("..") && !/^[A-Za-z]:/.test(desdeElRepo)) {
    salir("La copia tiene datos personales: guárdala fuera del repositorio.");
  }
  const indice = join(base, "indice.json");
  const guardado = existsSync(indice)
    ? JSON.parse(readFileSync(indice, "utf8"))
    : { origen: new URL(SUPABASE_URL).host, archivos: {} };
  // Para no mezclar la copia de producción con la de staging.
  if (guardado.origen !== new URL(SUPABASE_URL).host) {
    salir(`Esa copia es de ${guardado.origen}. Usa otra carpeta.`);
  }
  const enDisco = (k) => {
    const destino = resolve(base, "archivos", ...k.split("/"));
    if (!destino.startsWith(resolve(base, "archivos") + sep))
      throw new Error("Ruta fuera de la copia");
    return destino;
  };
  return {
    archivos: guardado.archivos,
    enDisco,
    guardar() {
      mkdirSync(base, { recursive: true });
      // Primero aparte: si se corta a la mitad, el índice anterior sigue sirviendo.
      writeFileSync(`${indice}.nuevo`, JSON.stringify(guardado, null, 1));
      renameSync(`${indice}.nuevo`, indice);
    },
  };
}

async function copiar(carpeta, ahora = Date.now()) {
  const copia = abrir(carpeta);
  const hay = (await Promise.all(Object.keys(LO_USA).map((b) => listar(b)))).flat();
  const vivos = new Set(hay.map(clave));
  const nuevos = hay.filter((a) => copia.archivos[clave(a)]?.version !== a.version);
  try {
    await enTandas(nuevos, async (a) => {
      const r = await pedir("GET", direccion(a.bucket, a.ruta));
      const bytes = Buffer.from(await r.arrayBuffer());
      const destino = copia.enDisco(clave(a));
      mkdirSync(dirname(destino), { recursive: true });
      writeFileSync(destino, bytes);
      copia.archivos[clave(a)] = {
        version: a.version,
        tipo: a.tipo,
        bytes: bytes.length,
        sha256: huella(bytes),
      };
    });
    let quitados = 0;
    for (const [k, a] of Object.entries(copia.archivos)) {
      if (vivos.has(k)) delete a.falta_desde;
      else if (!a.falta_desde) a.falta_desde = new Date(ahora).toISOString();
      else if (ahora - Date.parse(a.falta_desde) >= DIAS_DE_MARGEN * 86_400_000) {
        rmSync(copia.enDisco(k), { force: true });
        delete copia.archivos[k];
        quitados++;
      }
    }
    return { total: hay.length, copiados: nuevos.length, quitados };
  } finally {
    copia.guardar();
  }
}

function comprobar(carpeta) {
  const copia = abrir(carpeta);
  const lista = Object.entries(copia.archivos);
  const malos = lista.filter(([k, a]) => {
    const destino = copia.enDisco(k);
    return !existsSync(destino) || huella(readFileSync(destino)) !== a.sha256;
  });
  return { total: lista.length, malos: malos.map(([k]) => k) };
}

async function seUsa(bucket, ruta) {
  for (const [tabla, filtro] of LO_USA[bucket](ruta)) {
    const [columna, valor] = Object.entries(filtro)[0];
    const consulta = new URLSearchParams({ select: columna, [columna]: `eq.${valor}`, limit: "1" });
    const r = await pedir("GET", `/rest/v1/${tabla}?${consulta}`);
    if ((await r.json()).length) return true;
  }
  return false;
}

async function regresar(carpeta) {
  const { malos } = comprobar(carpeta);
  if (malos.length)
    throw new Error(`La copia tiene ${malos.length} archivos dañados; no se subió nada.`);
  const copia = abrir(carpeta);
  const hay = new Set(
    (await Promise.all(Object.keys(LO_USA).map((b) => listar(b)))).flat().map(clave),
  );
  const faltan = Object.entries(copia.archivos).filter(([k]) => !hay.has(k));
  let subidos = 0;
  await enTandas(faltan, async ([k, a]) => {
    const [bucket, ...partes] = k.split("/");
    const ruta = partes.join("/");
    if (!(await seUsa(bucket, ruta))) return;
    // Sin `x-upsert`: si mientras tanto alguien subió otro, se queda el suyo.
    await pedir("POST", direccion(bucket, ruta), {
      cuerpo: readFileSync(copia.enDisco(k)),
      tipo: a.tipo,
    });
    subidos++;
  });
  return { faltaban: faltan.length, subidos, sinUso: faltan.length - subidos };
}

/** Los tres pasos con una empresa inventada, que se borra al final. */
async function ensayo() {
  if (!esLocal) salir("El ensayo solo corre contra la base local.");
  const carpeta = mkdtempSync(join(tmpdir(), "inarimex-archivos-"));
  const id = randomUUID();
  const logo = `${id}/logo.webp`;
  const bytes = Buffer.from(`logo de ensayo ${id}`);
  const revisar = (bien, que) => {
    if (!bien) throw new Error(`No pasó: ${que}`);
    console.log(`  bien  ${que}`);
  };
  const enStorage = async () => {
    const r = await pedir("GET", direccion("logos-empresas", logo)).catch(() => null);
    return r && Buffer.from(await r.arrayBuffer());
  };
  const quitarLogo = () =>
    pedir("DELETE", "/storage/v1/object/logos-empresas", { cuerpo: { prefixes: [logo] } });
  try {
    await pedir("POST", "/rest/v1/organizaciones", {
      cuerpo: { id, nombre_comercial: "E2E Respaldo", sector: "salud", logo_path: logo },
    });
    await pedir("POST", direccion("logos-empresas", logo), { cuerpo: bytes, tipo: "image/webp" });

    const primera = await copiar(carpeta);
    revisar(
      primera.copiados === primera.total && primera.total > 0,
      `copia los ${primera.total} archivos`,
    );
    revisar((await copiar(carpeta)).copiados === 0, "la segunda vez no vuelve a bajar nada");
    revisar(comprobar(carpeta).malos.length === 0, "la copia está completa");

    await quitarLogo();
    revisar((await copiar(carpeta)).quitados === 0, "uno borrado por accidente sigue en la copia");
    const vuelta = await regresar(carpeta);
    revisar(vuelta.subidos === 1 && (await enStorage())?.equals(bytes), "y regresa idéntico");

    await quitarLogo();
    await pedir("PATCH", `/rest/v1/organizaciones?id=eq.${id}`, { cuerpo: { logo_path: null } });
    revisar(
      (await regresar(carpeta)).subidos === 0 && !(await enStorage()),
      "lo que la base ya no usa no regresa",
    );
    await copiar(carpeta);
    const luego = Date.now() + (DIAS_DE_MARGEN + 1) * 86_400_000;
    revisar(
      (await copiar(carpeta, luego)).quitados === 1,
      `y sale de la copia a los ${DIAS_DE_MARGEN} días`,
    );

    const [k] = Object.keys(abrir(carpeta).archivos);
    if (k) {
      writeFileSync(abrir(carpeta).enDisco(k), "dañado");
      revisar(comprobar(carpeta).malos.length === 1, "se da cuenta de un archivo dañado");
    }
  } finally {
    await quitarLogo().catch(() => undefined);
    await pedir("DELETE", `/rest/v1/organizaciones?id=eq.${id}`);
    rmSync(carpeta, { recursive: true, force: true });
  }
}

const [accion, carpeta] = process.argv.slice(2);
try {
  if (accion === "copiar") {
    const r = await copiar(carpeta);
    console.log(`Copia al día: ${r.total} archivos, ${r.copiados} nuevos, ${r.quitados} quitados.`);
  } else if (accion === "comprobar") {
    const r = comprobar(carpeta);
    console.log(`${r.total} archivos, ${r.malos.length} dañados.`);
    if (r.malos.length) process.exitCode = 1;
  } else if (accion === "regresar") {
    const r = await regresar(carpeta);
    console.log(`Faltaban ${r.faltaban}: ${r.subidos} regresaron y ${r.sinUso} ya no se usan.`);
  } else if (accion === "ensayo") {
    await ensayo();
    console.log("El respaldo de archivos funciona.");
  } else {
    salir("Uso: pnpm respaldo:archivos copiar|comprobar|regresar <carpeta>, o ensayo.");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
