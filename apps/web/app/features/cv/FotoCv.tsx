import { Aviso, Boton } from "@inarimex/ui";
import { type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";

// RF-11 · foto: se elige de la galería o la cámara, se recorta en círculo y se comprime en el
// celular a 600 × 600 WebP (JPEG si el navegador no sabe hacer WebP, como Safari viejo).
// Re-dibujarla en un canvas también quita los metadatos de la foto original (ubicación GPS).

const LADO = 600;
/** Lado del visor en px; coincide con la clase size-60 de Tailwind. */
const VISOR = 240;
const MAXIMO_ORIGEN = 8 * 1024 * 1024;

type Recorte = { imagen: HTMLImageElement; url: string; zoom: number; x: number; y: number };

/** Lado del cuadro recortado, en píxeles de la imagen original, para un zoom dado. */
const ladoFuente = (img: HTMLImageElement, zoom: number) =>
  Math.min(img.naturalWidth, img.naturalHeight) / zoom;

function limitar(r: Recorte): Recorte {
  const lado = ladoFuente(r.imagen, r.zoom);
  const maxX = (r.imagen.naturalWidth - lado) / 2;
  const maxY = (r.imagen.naturalHeight - lado) / 2;
  return { ...r, x: Math.max(-maxX, Math.min(maxX, r.x)), y: Math.max(-maxY, Math.min(maxY, r.y)) };
}

async function comprimir(r: Recorte): Promise<Blob> {
  const lienzo = document.createElement("canvas");
  lienzo.width = LADO;
  lienzo.height = LADO;
  const ctx = lienzo.getContext("2d");
  if (!ctx) throw new Error("sin canvas");
  const lado = ladoFuente(r.imagen, r.zoom);
  const sx = (r.imagen.naturalWidth - lado) / 2 + r.x;
  const sy = (r.imagen.naturalHeight - lado) / 2 + r.y;
  ctx.drawImage(r.imagen, sx, sy, lado, lado, 0, 0, LADO, LADO);
  const enFormato = (tipo: string, calidad: number) =>
    new Promise<Blob | null>((resolver) => lienzo.toBlob(resolver, tipo, calidad));
  const webp = await enFormato("image/webp", 0.85);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await enFormato("image/jpeg", 0.85);
  if (!jpeg) throw new Error("no se pudo comprimir");
  return jpeg;
}

export function FotoCv({
  fotoUrl,
  iniciales,
  error: errorServidor,
}: {
  fotoUrl: string | null;
  iniciales: string;
  error?: string | undefined;
}) {
  const fetcher = useFetcher<{ ok?: true; error?: string; campos?: Record<string, string> }>();
  const entrada = useRef<HTMLInputElement>(null);
  const arrastre = useRef<{ x: number; y: number } | null>(null);
  const imagenRecorte = useRef<HTMLImageElement>(null);
  const [recorte, setRecorte] = useState<Recorte | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const enviando = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      setRecorte((r) => {
        if (r) URL.revokeObjectURL(r.url);
        return null;
      });
    }
  }, [fetcher.state, fetcher.data]);

  // Posición de la imagen en el visor. Se aplica sobre el elemento (CSSOM) y no con style="":
  // la CSP de la app (style-src 'self') bloquea los estilos en línea.
  useLayoutEffect(() => {
    const img = imagenRecorte.current;
    if (!recorte || !img) return;
    const lado = ladoFuente(recorte.imagen, recorte.zoom);
    const escala = VISOR / lado;
    img.style.width = `${recorte.imagen.naturalWidth * escala}px`;
    img.style.left = `${-((recorte.imagen.naturalWidth - lado) / 2 + recorte.x) * escala}px`;
    img.style.top = `${-((recorte.imagen.naturalHeight - lado) / 2 + recorte.y) * escala}px`;
  }, [recorte]);

  function elegir(archivo: File | undefined) {
    setErrorLocal(null);
    if (!archivo) return;
    if (!archivo.type.startsWith("image/")) return setErrorLocal("Elige una imagen.");
    if (archivo.size > MAXIMO_ORIGEN)
      return setErrorLocal("La foto pesa más de 8 MB. Prueba con otra.");
    const url = URL.createObjectURL(archivo);
    const imagen = new Image();
    imagen.onload = () => setRecorte({ imagen, url, zoom: 1, x: 0, y: 0 });
    imagen.onerror = () => {
      URL.revokeObjectURL(url);
      setErrorLocal("No pudimos abrir esa imagen. Prueba con otra.");
    };
    imagen.src = url;
  }

  async function guardar() {
    if (!recorte) return;
    try {
      const blob = await comprimir(recorte);
      const datos = new FormData();
      datos.append("foto", blob, blob.type === "image/webp" ? "foto.webp" : "foto.jpg");
      fetcher.submit(datos, {
        method: "post",
        action: "/candidato/cv/foto",
        encType: "multipart/form-data",
      });
    } catch {
      setErrorLocal("No pudimos preparar tu foto. Prueba con otra.");
    }
  }

  function mover(evento: PointerEvent<HTMLDivElement>) {
    if (!recorte || !arrastre.current) return;
    const escala = ladoFuente(recorte.imagen, recorte.zoom) / VISOR;
    const dx = (evento.clientX - arrastre.current.x) * escala;
    const dy = (evento.clientY - arrastre.current.y) * escala;
    arrastre.current = { x: evento.clientX, y: evento.clientY };
    setRecorte(limitar({ ...recorte, x: recorte.x - dx, y: recorte.y - dy }));
  }

  const error = errorLocal ?? fetcher.data?.campos?.foto ?? fetcher.data?.error ?? errorServidor;

  if (recorte) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-tarjeta border border-mist bg-paper-2 p-4">
        <p className="text-sm text-ink-soft">Arrastra para acomodar tu foto.</p>
        <div
          className="relative size-60 touch-none overflow-hidden rounded-full bg-sky-100 ring-4 ring-sky-200"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            arrastre.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={mover}
          onPointerUp={() => {
            arrastre.current = null;
          }}
        >
          <img
            ref={imagenRecorte}
            src={recorte.url}
            alt="Tu foto, recortada"
            draggable={false}
            className="pointer-events-none absolute max-w-none select-none"
          />
        </div>
        <label className="flex w-full max-w-60 flex-col gap-1 text-sm text-ink-soft">
          Acercar
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={recorte.zoom}
            onChange={(e) =>
              setRecorte(limitar({ ...recorte, zoom: Number(e.currentTarget.value) }))
            }
            className="accent-navy"
          />
        </label>
        {error && <Aviso tono="error">{error}</Aviso>}
        <div className="flex w-full gap-2">
          <Boton
            variante="contorno"
            className="flex-1"
            onClick={() => setRecorte(null)}
            disabled={enviando}
          >
            Cancelar
          </Boton>
          <Boton variante="secundario" className="flex-1" onClick={guardar} cargando={enviando}>
            Usar foto
          </Boton>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4">
        {fotoUrl ? (
          <img src={fotoUrl} alt="Tu foto" className="size-20 rounded-full object-cover" />
        ) : (
          <div
            aria-hidden="true"
            className="flex size-20 items-center justify-center rounded-full bg-sky-100 text-2xl font-semibold text-navy"
          >
            {iniciales}
          </div>
        )}
        <div className="flex flex-col items-start">
          <span className="text-sm font-medium text-ink-soft">Foto (opcional)</span>
          <Boton variante="texto" className="px-0" onClick={() => entrada.current?.click()}>
            {fotoUrl ? "Cambiar foto" : "Agregar foto"}
          </Boton>
          {fotoUrl && (
            <fetcher.Form method="post" action="/candidato/cv/foto" encType="multipart/form-data">
              <input type="hidden" name="intencion" value="quitar" />
              <Boton
                type="submit"
                variante="texto"
                className="px-0 text-ink-muted"
                cargando={enviando}
              >
                Quitar foto
              </Boton>
            </fetcher.Form>
          )}
        </div>
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label="Elegir foto"
        onChange={(e) => {
          elegir(e.currentTarget.files?.[0]);
          e.currentTarget.value = "";
        }}
      />
      {error && <Aviso tono="error">{error}</Aviso>}
    </div>
  );
}
