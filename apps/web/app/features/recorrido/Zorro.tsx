import { unir } from "@inarimex/ui";
import type { ReactNode } from "react";

/**
 * El zorro mensajero (REQUERIMIENTOS 9.4), copiado del SVG de la landing (Landing-InariMex,
 * index.html). Colores fijos de la marca en atributos `fill`: no usa estilos en línea (CSP).
 * PENDIENTE (C): moverlo a packages/ui junto con el logo de la landing.
 */
export function Zorro({
  className,
  moverCola = false,
}: {
  className?: string;
  moverCola?: boolean;
}) {
  return (
    <svg
      viewBox="80 20 345 445"
      aria-hidden="true"
      className={unir("h-auto overflow-visible", className)}
    >
      <g className={moverCola ? "zorro-cola" : undefined}>
        <path
          d="M258 356 C 356 300, 428 372, 392 426 C 366 462, 270 458, 186 452 C 148 449, 130 436, 146 424 C 210 430, 300 432, 326 402 C 348 376, 320 352, 258 356 Z"
          fill="#1C3561"
        />
        <path
          d="M258 356 C 336 326, 384 364, 378 404 L 326 402 C 348 376, 320 352, 258 356 Z"
          fill="#2B4675"
        />
        <path
          d="M186 452 C 148 449, 130 436, 146 424 C 172 427, 196 429, 220 430 C 214 438, 214 446, 222 454 Z"
          fill="#FBF6EE"
        />
      </g>
      <g>
        <path
          d="M150 196 L 214 186 L 262 236 L 290 332 L 274 412 L 146 412 L 136 330 L 146 258 Z"
          fill="#F3842E"
        />
        <path d="M214 186 L 262 236 L 290 332 L 274 412 L 238 412 L 248 300 Z" fill="#DE6F1F" />
        <path d="M150 196 L 214 192 L 206 268 L 176 312 L 148 258 Z" fill="#FBF6EE" />
        <path d="M158 296 L 182 304 L 180 412 L 162 412 Z" fill="#F79A52" />
        <path d="M200 304 L 224 296 L 222 412 L 204 412 Z" fill="#E87A27" />
        <path d="M161 384 L 181 384 L 180 412 L 152 412 Q 150 402 161 396 Z" fill="#1C3561" />
        <path d="M203 384 L 223 384 L 223 396 Q 234 402 232 412 L 204 412 Z" fill="#1C3561" />
      </g>
      <g>
        <path d="M118 106 L 136 30 L 170 88 Z" fill="#F3842E" />
        <path d="M131 94 L 139 52 L 157 86 Z" fill="#1C3561" />
        <path d="M186 84 L 224 26 L 232 100 Z" fill="#DE6F1F" />
        <path d="M199 84 L 220 50 L 223 92 Z" fill="#1C3561" />
        <path
          d="M118 102 L 156 82 L 230 94 L 244 142 L 204 190 L 124 186 L 84 164 L 110 134 Z"
          fill="#F3842E"
        />
        <path d="M156 82 L 230 94 L 244 142 L 204 190 L 188 130 Z" fill="#E87A27" />
        <path d="M244 142 L 256 170 L 204 190 Z" fill="#F3842E" />
        <path d="M84 164 L 124 186 L 204 190 L 174 154 L 126 150 Z" fill="#FBF6EE" />
        <circle cx="89" cy="163" r="7.5" fill="#1C3561" />
        <path
          d="M140 129 Q 153 118 166 129"
          stroke="#1C3561"
          strokeWidth="5.5"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/** Globo de diálogo del zorro: mensajes cortos, sin abusar (RNF-03). */
export function ZorroDice({ children, oscuro = false }: { children: ReactNode; oscuro?: boolean }) {
  return (
    <div className="flex items-end gap-3">
      <Zorro className="w-14 shrink-0" />
      <p
        className={unir(
          "relative rounded-tarjeta border px-4 py-3 text-base",
          oscuro
            ? "border-navy-700 bg-navy-deep text-paper"
            : "border-mist bg-paper-2 text-ink-soft",
        )}
      >
        {children}
      </p>
    </div>
  );
}

/**
 * Aviso de confirmación que da el zorro (docs/IDENTIDAD.md, regla 1): se ve quién te habla.
 * Azul marino con el zorro a la izquierda; para "¡Listo! Ya agregué…".
 */
export function AvisoZorro({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-campo bg-navy py-2 pr-4 pl-2 text-sm text-paper-2"
    >
      <span className="flex size-12 shrink-0 items-end justify-center overflow-hidden rounded-full bg-navy-deep">
        <Zorro className="w-9 translate-y-1" />
      </span>
      <p>{children}</p>
    </div>
  );
}
