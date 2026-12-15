import { clasesBoton, Logo } from "@inarimex/ui";
import { useState } from "react";
import { Link, redirect } from "react-router";
import { destinoTrasEntrar } from "../../server/dominios/plataforma";
import { obtenerSesion } from "../../server/nucleo";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "../features/recorrido/PantallaDeCarga";
import { Zorro } from "../features/recorrido/Zorro";
import type { Route } from "./+types/inicio";

// Bienvenida: primera pantalla de la app instalada (prospecto docs/pantallas/m1-pwa-candidato.png).
// Sin sesión: crear cuenta o entrar. Con sesión: directo a su inicio.
// Ruta de C (D-009 en docs/DECISIONES.md): la hizo A con el visto bueno de C.
//
// NOTA (demo-luis-11-dic-diseno): se agregó la ciudad de fondo (CiudadFondo) a propuesta de
// B (Juan Pablo) con visto bueno de A (Emmanuel). Toca pantalla de C → pendiente OK de Curiel y
// la decisión de identidad ciudad-vs-volcanes en docs/DECISIONES.md (D-014). No pasa a main sin eso.

// Silueta de ciudad en capas, solo con la paleta de la marca (RNF-04: sin sombras ni gradientes).
// Decorativa (aria-hidden) y estática. Una sola silueta que va del lado derecho, detrás del zorro.
type Ventana = readonly [number, number, string, number]; // [x, y, token de color, opacidad]
type Silueta = { atras: string; medio: string; frente: string; ventanas: readonly Ventana[] };

const CIUDAD_MOVIL: Silueta = {
  atras:
    "M -20 430 L -20 300 L -20 109 L 54 109 L 54 300 L 70 300 L 70 123 L 145 123 L 145 300 L 157 300 L 157 156 L 240 156 L 240 300 L 246 300 L 246 120 L 324 120 L 324 300 L 338 300 L 338 157 L 423 157 L 423 300 L 428 300 L 428 142 L 502 142 L 502 300 L 508 300 L 508 112 L 559 112 L 559 300 L 575 300 L 575 99 L 665 99 L 665 300 L 580 430 Z",
  medio:
    "M -20 430 L -20 345 L -20 208 L 75 208 L 75 345 L 80 345 L 80 170 L 127 170 L 127 345 L 135 345 L 135 197 L 208 197 L 208 345 L 220 345 L 220 229 L 288 229 L 288 345 L 303 345 L 303 211 L 361 211 L 361 345 L 372 345 L 372 217 L 418 217 L 418 345 L 431 345 L 431 242 L 506 242 L 506 345 L 511 345 L 511 182 L 562 182 L 562 345 L 572 345 L 572 180 L 619 180 L 619 345 L 580 430 Z",
  frente:
    "M -20 430 L -20 395 L -20 246 L 46 246 L 46 395 L 56 395 L 56 259 L 143 259 L 143 395 L 148 395 L 148 253 L 228 253 L 228 395 L 237 395 L 237 258 L 320 258 L 320 395 L 332 395 L 332 261 L 391 261 L 391 395 L 396 395 L 396 212 L 469 212 L 469 395 L 474 395 L 474 254 L 535 254 L 535 395 L 547 395 L 547 258 L 620 258 L 620 395 L 580 430 Z",
  ventanas: [
    [102, 281, "orange-300", 0.9],
    [102, 315, "orange", 0.75],
    [164, 309, "orange-300", 0.75],
    [194, 343, "orange-300", 0.9],
    [253, 314, "sky-200", 0.55],
    [490, 310, "sky-200", 0.75],
    [593, 280, "orange", 0.75],
    [-4, 298, "orange", 0.75],
    [26, 298, "orange", 0.9],
    [181, 253, "orange", 0.55],
    [266, 319, "orange-300", 0.9],
    [477, 298, "orange", 0.75],
    [527, 204, "orange-300", 0.55],
    [527, 238, "orange", 0.9],
    [527, 272, "orange-300", 0.55],
  ],
};

function SiluetaCiudad({
  ciudad,
  viewBox,
  className,
}: {
  ciudad: Silueta;
  viewBox: string;
  className: string;
}) {
  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio="xMaxYMax slice"
      className={className}
      aria-hidden="true"
    >
      <path d={ciudad.atras} fill="var(--color-sky-600)" opacity={0.5} />
      <path d={ciudad.medio} fill="var(--color-navy-700)" />
      <path d={ciudad.frente} fill="var(--color-navy-deep)" />
      {ciudad.ventanas.map(([x, y, token, op]) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width={10}
          height={13}
          rx={1.5}
          fill={`var(--color-${token})`}
          opacity={op}
        />
      ))}
    </svg>
  );
}

function CiudadFondo() {
  // La ciudad solo va del lado derecho, detrás del zorro, y sube hasta la mitad de la pantalla.
  // El lado izquierdo queda con el fondo liso para que el texto se lea bien.
  return (
    <div
      className="pointer-events-none absolute right-0 bottom-0 h-[50%] w-[64%] sm:w-[56%] lg:h-[58%] lg:w-[50%]"
      aria-hidden="true"
    >
      <SiluetaCiudad ciudad={CIUDAD_MOVIL} viewBox="0 0 560 430" className="h-full w-full" />
    </div>
  );
}

export function meta(_: Route.MetaArgs) {
  return [
    { title: "InariMex · Cada talento tiene su lugar" },
    {
      name: "description",
      content: "Arma tu CV gratis y recibe vacantes de tu zona. O publica las tuyas y contrata.",
    },
  ];
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const { sesion } = await obtenerSesion(request, context.cloudflare.env);
  if (sesion) throw redirect(destinoTrasEntrar(sesion.rol));
  return null;
}

export default function Bienvenida() {
  // Al abrir la app sale la pantalla de carga de inarimex.com, igual que en el inicio del candidato.
  const [conCarga] = useState(seMuestraPantallaDeCarga);
  return (
    <main className="fondo-oscuro relative flex min-h-dvh flex-col overflow-hidden bg-navy-900 px-6 pt-[max(3.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-16 sm:pt-[max(2.5rem,env(safe-area-inset-top))]">
      {conCarga && <PantallaDeCarga />}
      <CiudadFondo />
      <div
        className={`relative z-10 mx-auto grid w-full max-w-md flex-1 grid-cols-1 grid-rows-[auto_auto_1fr_auto] lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr_auto_1fr] lg:gap-x-20 lg:px-6 ${conCarga ? "entrada-tras-carga" : "entrada-pantalla"}`}
      >
        <Logo fondo="oscuro" className="text-3xl lg:col-span-2" />

        <div className="mt-6 flex flex-col gap-3 lg:col-start-1 lg:row-start-3">
          <h1 className="text-3xl leading-tight font-semibold text-paper lg:text-6xl">
            Cada talento tiene <span className="text-orange">su lugar.</span>
          </h1>
          <p className="text-lg text-sky-200 lg:max-w-lg lg:text-xl">
            Mira cuántas vacantes hay cerca de ti, sin crear cuenta. Luego armas tu CV gratis en 5
            minutos.
          </p>
        </div>

        {/* El zorro enfrente de la ciudad, del lado derecho; respira y mueve la colita. */}
        <div className="flex items-end justify-end py-4 pr-2 lg:col-start-2 lg:row-span-3 lg:row-start-2 lg:justify-center lg:py-0 lg:pb-10">
          <div className="zorro-vigila">
            <Zorro moverCola className="w-32 sm:w-40 lg:w-72" />
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:col-start-1 lg:row-start-4 lg:max-w-md lg:self-start">
          {/* Primero ves lo que hay (sin cuenta) y luego te registras, como en Duolingo. */}
          <Link to="/vacantes-cerca" className={`${clasesBoton("principal", true)} boton-toque`}>
            Ver vacantes cerca de mí
          </Link>
          <Link
            to="/entrar"
            className="boton-toque inline-flex min-h-11 items-center justify-center rounded-campo border border-navy-700 bg-navy-900 px-5 font-semibold text-paper hover:bg-navy-deep"
          >
            Ya tengo cuenta
          </Link>
          <Link
            to="/registro?rol=empresa"
            className="inline-flex min-h-11 items-center justify-center text-sm text-sky-200 underline-offset-4 hover:text-paper hover:underline"
          >
            ¿Buscas personal? Registra tu empresa
          </Link>
        </div>
      </div>
    </main>
  );
}
