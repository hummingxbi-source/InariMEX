import { unir } from "@inarimex/ui";

// Color e inicial de cada empresa en las vacantes que ve el candidato.
// MIENTRAS TANTO: la tabla de empresas (B) aún no guarda logo ni color. Se elige un color de la
// paleta a partir del nombre (siempre el mismo para la misma empresa) y se muestran sus iniciales.
// Cuando B agregue el logo, LogoEmpresa lo muestra en lugar de las iniciales.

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
  className,
}: {
  empresa: string;
  tamano?: keyof typeof TAMANOS;
  borde?: boolean;
  className?: string;
}) {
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
