import { unir } from "@inarimex/ui";

// Color e inicial de cada empresa en las vacantes que ve el candidato.
// Con logo (D-033), el cuadro muestra el logo y los carteles toman sus colores: el mismo logo,
// muy ampliado y desenfocado, queda de fondo como un degradado. Sin logo, un color de la paleta
// elegido por el nombre (siempre el mismo para la misma empresa) y sus iniciales.

/** Dirección del logo que sirve el Worker, o null si la empresa no tiene. */
export function urlDeLogo(vacanteId: string | null | undefined, tiene: boolean): string | null {
  return vacanteId && tiene ? `/candidato/vacantes/${vacanteId}/logo` : null;
}

const MARCAS = ["marca-0", "marca-1", "marca-2", "marca-3", "marca-4"] as const;

/** Clase de color de la empresa (fondo de su color y texto claro). */
export function claseMarca(empresa: string): (typeof MARCAS)[number] {
  let h = 0;
  for (const c of empresa) h = (h * 31 + (c.codePointAt(0) ?? 0)) >>> 0;
  return MARCAS[h % MARCAS.length] ?? "marca-0";
}

const PALABRAS_VACIAS = new Set([
  "de",
  "del",
  "la",
  "las",
  "el",
  "los",
  "y",
  "ficticia",
  "ficticio",
  "ejemplo",
]);

/** "Clínica Ficticia Santa Lucía" → "SL"; "Hospital Ejemplo del Sur" → "HS". */
export function inicialesEmpresa(empresa: string): string {
  const palabras = empresa.split(/\s+/).filter((p) => p && !PALABRAS_VACIAS.has(p.toLowerCase()));
  const utiles = palabras.length > 2 ? palabras.slice(-2) : palabras;
  return (utiles.map((p) => p[0]).join("") || empresa.slice(0, 1)).toUpperCase();
}

/** "$15 a 18 mil": el sueldo corto, para leerse de un vistazo. */
export function sueldoCorto(min: number | null, max: number | null): string {
  if (min === null || max === null) return "Sueldo por definir";
  const mil = (n: number) => {
    const m = n / 1000;
    return Number.isInteger(m) ? String(m) : m.toFixed(1);
  };
  if (min === max) return `$${mil(min)} mil`;
  return `$${mil(min)} a ${mil(max)} mil`;
}

const TAMANOS = {
  chico: "size-10 rounded-[11px] text-sm",
  medio: "size-12 rounded-[13px] text-base",
  grande: "size-14 rounded-2xl text-lg",
} as const;

/** El cuadro de la empresa: su color y sus iniciales. `borde` para ponerlo sobre su mismo color. */
export function LogoEmpresa({
  empresa,
  tamano = "medio",
  borde = false,
  logoUrl = null,
  className,
}: {
  empresa: string;
  tamano?: keyof typeof TAMANOS;
  borde?: boolean;
  logoUrl?: string | null;
  className?: string;
}) {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt=""
        className={unir(
          "shrink-0 object-cover",
          TAMANOS[tamano],
          borde && "border-2 border-paper-2",
          className,
        )}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={unir(
        "flex shrink-0 items-center justify-center font-semibold",
        claseMarca(empresa),
        TAMANOS[tamano],
        borde && "border-2 border-paper-2",
        className,
      )}
    >
      {inicialesEmpresa(empresa)}
    </span>
  );
}

/**
 * Fondo de un cartel: el color de la empresa y, si tiene logo, el logo ampliado y desenfocado
 * encima (sus colores hechos degradado), con una sombra suave abajo para que el texto se lea.
 * El cartel que lo usa lleva `relative isolate overflow-hidden` y su contenido `relative`.
 */
export function FondoMarca({ logoUrl }: { logoUrl: string | null }) {
  if (!logoUrl) return null;
  return (
    <>
      <img
        src={logoUrl}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 -z-10 size-full translate-x-1/3 -translate-y-1/4 scale-[2.6] object-cover blur-2xl saturate-[1.2]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-b from-navy-900/0 via-navy-900/10 to-navy-900/55"
      />
    </>
  );
}
