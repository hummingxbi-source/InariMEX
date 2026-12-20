import { IconoAlerta, IconoCerrar, IconoPalomita, unir } from "@inarimex/ui";
import { type DragEvent, useEffect, useId, useRef, useState } from "react";
import { IconoDocumento, IconoSubir } from "../vacantes/iconos";

const RUTA = "/empresa/verificacion/documento";
const DIEZ_MB = 10 * 1024 * 1024;
const TIPOS = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const SIN_CONEXION = "No pudimos subirlo. Revisa tu conexión e inténtalo otra vez.";

type Archivo = { nombre: string; bytes: number; miniatura: string | null };
/** Lo que el servidor leyó de la constancia en PDF (D-075). */
export type DatosLeidos = {
  rfc: string | null;
  razonSocial: string | null;
  cpFiscal: string | null;
};
type Estado =
  | { fase: "vacio" }
  | { fase: "subiendo"; archivo: Archivo; avance: number }
  | { fase: "listo"; archivo: Archivo; quitando?: boolean };

const peso = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

function revisar(archivo: File): string | null {
  if (archivo.size === 0) return "El archivo está vacío. Elige otro.";
  if (archivo.size > DIEZ_MB) {
    return `Pesa ${peso(archivo.size)} y el máximo son 10 MB. Sube uno más ligero.`;
  }
  return TIPOS.includes(archivo.type) ? null : "Sube un PDF o una foto en JPG o PNG.";
}

/**
 * Documento que se sube en cuanto se elige o se suelta, con su avance real. Inspirado en
 * `file-upload` de Kokonut UI (MIT, @dorianbaffier), sin sus dependencias. El servidor vuelve a
 * revisar tipo y peso.
 */
export function SubirDocumento({
  documento,
  etiqueta,
  ayuda,
  guardado,
  descarga,
  error,
  alOcupar,
  alLeer,
}: {
  documento: "constancia" | "frente" | "reverso";
  etiqueta: string;
  ayuda?: string;
  /** Lo que ya estaba guardado al abrir la pantalla. */
  guardado: { bytes: number } | null;
  descarga?: string | undefined;
  error?: string | undefined;
  /** Avisa si hay una subida en curso, para no enviar el formulario a medias. */
  alOcupar?: (ocupado: boolean) => void;
  /** La constancia se pudo leer: llega lo que trae para llenar el formulario. */
  alLeer?: (datos: DatosLeidos) => void;
}) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const subida = useRef<XMLHttpRequest | null>(null);
  const [encima, setEncima] = useState(false);
  const [propio, setPropio] = useState<string | null>(null);
  const [cambio, setCambio] = useState(false);
  const [estado, setEstado] = useState<Estado>(
    guardado
      ? {
          fase: "listo",
          archivo: { nombre: "Archivo guardado", bytes: guardado.bytes, miniatura: null },
        }
      : { fase: "vacio" },
  );
  const miniatura = estado.fase === "vacio" ? null : estado.archivo.miniatura;
  useEffect(
    () => () => {
      if (miniatura) URL.revokeObjectURL(miniatura);
    },
    [miniatura],
  );
  useEffect(() => () => subida.current?.abort(), []);

  // Lo que faltaba al enviar deja de importar en cuanto hay un archivo.
  const mensaje = propio ?? (estado.fase === "vacio" ? error : undefined);

  function mandar(datos: FormData, alAvanzar?: (avance: number) => void) {
    return new Promise<string | null>((resolver) => {
      const peticion = new XMLHttpRequest();
      subida.current = peticion;
      peticion.open("POST", RUTA);
      peticion.upload.onprogress = (e) => {
        if (e.lengthComputable) alAvanzar?.(Math.round((e.loaded / e.total) * 100));
      };
      peticion.onload = () => {
        try {
          const r = JSON.parse(peticion.responseText) as {
            ok?: boolean;
            error?: string;
            datos?: DatosLeidos | null;
          };
          if (r.ok && r.datos) alLeer?.(r.datos);
          resolver(r.ok ? null : (r.error ?? SIN_CONEXION));
        } catch {
          // La sesión terminó y respondió otra página.
          resolver("Tu sesión terminó. Vuelve a entrar y súbelo otra vez.");
        }
      };
      peticion.onerror = () => resolver(SIN_CONEXION);
      peticion.send(datos);
    });
  }

  async function subir(elegido: File | undefined) {
    if (entrada.current) entrada.current.value = "";
    if (!elegido || estado.fase !== "vacio") return;
    const problema = revisar(elegido);
    setPropio(problema);
    if (problema) return;
    const archivo = {
      nombre: elegido.name,
      bytes: elegido.size,
      miniatura: elegido.type.startsWith("image/") ? URL.createObjectURL(elegido) : null,
    };
    setCambio(true);
    setEstado({ fase: "subiendo", archivo, avance: 0 });
    alOcupar?.(true);
    const datos = new FormData();
    datos.set("documento", documento);
    datos.set("archivo", elegido);
    const fallo = await mandar(datos, (avance) => setEstado({ fase: "subiendo", archivo, avance }));
    alOcupar?.(false);
    setPropio(fallo);
    setEstado(fallo ? { fase: "vacio" } : { fase: "listo", archivo });
  }

  async function quitar() {
    if (estado.fase === "subiendo") {
      subida.current?.abort();
      alOcupar?.(false);
      setEstado({ fase: "vacio" });
      return;
    }
    if (estado.fase !== "listo") return;
    setEstado({ ...estado, quitando: true });
    const datos = new FormData();
    datos.set("documento", documento);
    datos.set("accion", "quitar");
    const fallo = await mandar(datos);
    if (!fallo) setCambio(true);
    setPropio(fallo);
    setEstado(fallo ? estado : { fase: "vacio" });
  }

  function soltar(e: DragEvent) {
    e.preventDefault();
    setEncima(false);
    void subir(e.dataTransfer.files[0]);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col">
        <span id={`${id}-nombre`} className="font-medium text-navy">
          {etiqueta}
        </span>
        {ayuda && <span className="text-sm text-ink-muted">{ayuda}</span>}
      </div>

      {estado.fase === "vacio" ? (
        <label
          htmlFor={documento}
          data-encima={encima}
          onDragOver={(e) => {
            e.preventDefault();
            setEncima(true);
          }}
          onDragLeave={() => setEncima(false)}
          onDrop={soltar}
          className={unir(
            "zona-subir flex cursor-pointer flex-col items-center gap-3 rounded-tarjeta border-2 border-dashed px-4 py-7 text-center",
            "hover:border-sky-500 hover:bg-sky-100 has-focus-visible:outline-3 has-focus-visible:outline-sky-500",
            encima
              ? "border-navy bg-sky-100"
              : mensaje
                ? "border-orange-texto bg-paper"
                : "border-sky-300 bg-paper",
          )}
        >
          <span className="zona-subir-icono flex size-12 items-center justify-center rounded-full bg-sky-200 text-navy">
            <IconoSubir tamano={24} />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold text-navy">
              {encima ? (
                "Suéltalo aquí"
              ) : (
                <>
                  <span className="pointer-coarse:hidden">Arrastra tu archivo o </span>
                  <span className="text-sky-600 underline underline-offset-4">
                    <span className="pointer-coarse:hidden">elígelo</span>
                    <span className="hidden pointer-coarse:inline">Elige un archivo o foto</span>
                  </span>
                </>
              )}
            </span>
            <span className="text-sm text-ink-muted">PDF, JPG o PNG de hasta 10 MB</span>
          </span>
          <input
            ref={entrada}
            id={documento}
            type="file"
            accept={TIPOS.join(",")}
            aria-label={`${etiqueta}, en PDF o foto`}
            aria-invalid={mensaje ? true : undefined}
            aria-describedby={mensaje ? `${id}-error` : undefined}
            onChange={(e) => {
              e.stopPropagation();
              void subir(e.currentTarget.files?.[0]);
            }}
            className="sr-only"
          />
        </label>
      ) : (
        <div className="documento-fila overflow-hidden rounded-tarjeta border border-mist bg-paper-2">
          <div className="flex items-center gap-3 p-3">
            {estado.archivo.miniatura ? (
              <img
                src={estado.archivo.miniatura}
                alt=""
                className="size-12 shrink-0 rounded-campo object-cover"
              />
            ) : (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-campo bg-sky-100 text-sky-600">
                <IconoDocumento tamano={24} />
              </span>
            )}
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium text-navy">{estado.archivo.nombre}</span>
              <span className="flex items-center gap-1.5 text-sm text-ink-muted tabular-nums">
                {estado.archivo.bytes > 0 && <span>{peso(estado.archivo.bytes)}</span>}
                {estado.fase === "subiendo" ? (
                  <span>{estado.avance < 100 ? `${estado.avance}%` : "Guardando"}</span>
                ) : (
                  <span className="flex items-center gap-1 font-medium text-cumple">
                    <IconoPalomita tamano={16} className="palomita" />
                    {cambio ? "Subido" : "Guardado"}
                  </span>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void quitar()}
              // Con todo enviado ya se está guardando: cancelar ahí no lo detendría.
              disabled={estado.fase === "listo" ? estado.quitando : estado.avance === 100}
              aria-label={
                estado.fase === "subiendo" ? `Cancelar ${etiqueta}` : `Quitar ${etiqueta}`
              }
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-sky-100 hover:text-navy disabled:opacity-50"
            >
              <IconoCerrar tamano={20} />
            </button>
          </div>
          {estado.fase === "subiendo" && (
            <progress
              className="avance"
              max={100}
              value={estado.avance}
              aria-labelledby={`${id}-nombre`}
            />
          )}
        </div>
      )}
      <span role="status" className="sr-only">
        {estado.fase === "listo" && cambio ? `${etiqueta}: subido` : ""}
      </span>

      {mensaje && (
        <p
          id={`${id}-error`}
          className="mensaje-campo flex items-start gap-1.5 text-sm font-semibold text-orange-texto"
        >
          <IconoAlerta tamano={16} className="mt-0.5 shrink-0" />
          {mensaje}
        </p>
      )}
      {descarga && !cambio && (
        <a
          href={descarga}
          className="inline-flex min-h-11 items-center self-start text-sm text-sky-600 underline-offset-4 hover:underline"
        >
          Descargar la que guardé
        </a>
      )}
    </div>
  );
}
