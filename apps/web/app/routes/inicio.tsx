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
// Decorativa (aria-hidden) y estática (respeta "reducir movimiento"). Dos siluetas: una angosta y
// alta para celular, una ancha y baja para computadora, para que ninguna se estire.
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

const CIUDAD_ESCRITORIO: Silueta = {
  atras:
    "M -30 400 L -30 280 L -30 50 L 107 50 L 107 280 L 127 280 L 127 95 L 264 95 L 264 280 L 276 280 L 276 58 L 379 58 L 379 280 L 401 280 L 401 80 L 541 80 L 541 280 L 552 280 L 552 103 L 644 103 L 644 280 L 659 280 L 659 149 L 757 149 L 757 280 L 764 280 L 764 110 L 920 110 L 920 280 L 940 280 L 940 66 L 1103 66 L 1103 280 L 1114 280 L 1114 159 L 1273 159 L 1273 280 L 1295 280 L 1295 153 L 1383 153 L 1383 280 L 1390 280 L 1390 130 L 1494 130 L 1494 280 L 1500 280 L 1500 119 L 1639 119 L 1639 280 L 1659 280 L 1659 53 L 1814 53 L 1814 280 L 1826 280 L 1826 131 L 1972 131 L 1972 280 L 1950 400 Z",
  medio:
    "M -30 400 L -30 330 L -30 220 L 87 220 L 87 330 L 93 330 L 93 191 L 248 191 L 248 330 L 267 330 L 267 163 L 395 163 L 395 330 L 412 330 L 412 138 L 508 138 L 508 330 L 520 330 L 520 174 L 634 174 L 634 330 L 640 330 L 640 151 L 748 151 L 748 330 L 768 330 L 768 217 L 851 217 L 851 330 L 859 330 L 859 177 L 1002 177 L 1002 330 L 1008 330 L 1008 150 L 1153 150 L 1153 330 L 1172 330 L 1172 132 L 1297 132 L 1297 330 L 1304 330 L 1304 130 L 1410 130 L 1410 330 L 1417 330 L 1417 183 L 1572 183 L 1572 330 L 1583 330 L 1583 203 L 1742 203 L 1742 330 L 1759 330 L 1759 133 L 1911 133 L 1911 330 L 1928 330 L 1928 194 L 2081 194 L 2081 330 L 1950 400 Z",
  frente:
    "M -30 400 L -30 375 L -30 197 L 91 197 L 91 375 L 109 375 L 109 223 L 272 223 L 272 375 L 280 375 L 280 211 L 428 211 L 428 375 L 445 375 L 445 221 L 599 221 L 599 375 L 621 375 L 621 226 L 728 226 L 728 375 L 736 375 L 736 128 L 871 128 L 871 375 L 879 375 L 879 212 L 989 212 L 989 375 L 1008 375 L 1008 91 L 1095 91 L 1095 375 L 1104 375 L 1104 75 L 1212 75 L 1212 375 L 1219 375 L 1219 86 L 1372 86 L 1372 375 L 1390 375 L 1390 179 L 1476 179 L 1476 375 L 1483 375 L 1483 201 L 1634 201 L 1634 375 L 1649 375 L 1649 199 L 1782 199 L 1782 375 L 1791 375 L 1791 157 L 1944 157 L 1944 375 L 1950 400 Z",
  ventanas: [
    [28, 303, "orange-300", 0.9],
    [28, 343, "orange", 0.75],
    [129, 329, "orange-300", 0.75],
    [243, 289, "sky-200", 0.55],
    [541, 287, "orange", 0.9],
    [756, 194, "orange", 0.9],
    [832, 234, "orange-300", 0.75],
    [1066, 197, "orange", 0.55],
    [1124, 221, "orange-300", 0.55],
    [1162, 181, "orange", 0.75],
    [1239, 312, "orange-300", 0.75],
    [1315, 272, "orange-300", 0.9],
    [1448, 285, "orange", 0.9],
    [1503, 227, "orange", 0.75],
    [1887, 223, "orange-300", 0.55],
    [113, 217, "orange", 0.75],
    [151, 217, "orange-300", 0.9],
    [189, 217, "sky-200", 0.9],
    [189, 257, "orange", 0.75],
    [363, 229, "orange", 0.75],
    [363, 269, "orange-300", 0.55],
    [432, 164, "orange", 0.9],
    [432, 204, "orange-300", 0.55],
    [540, 280, "orange", 0.9],
    [660, 217, "orange-300", 0.9],
    [698, 217, "orange-300", 0.55],
    [698, 297, "orange", 0.75],
    [788, 243, "orange", 0.75],
    [917, 283, "sky-200", 0.55],
    [955, 283, "orange", 0.9],
    [1028, 216, "orange-300", 0.75],
    [1066, 216, "orange", 0.75],
    [1192, 198, "orange-300", 0.75],
    [1230, 198, "sky-200", 0.55],
    [1268, 158, "orange", 0.55],
    [1324, 236, "orange-300", 0.9],
    [1513, 209, "orange", 0.55],
    [1603, 229, "orange-300", 0.9],
    [1779, 239, "orange-300", 0.9],
    [1855, 239, "orange-300", 0.55],
    [1855, 279, "orange", 0.75],
    [1986, 220, "orange-300", 0.55],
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
      preserveAspectRatio="xMidYMax slice"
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
          width={6}
          height={8}
          rx={1}
          fill={`var(--color-${token})`}
          opacity={op}
        />
      ))}
    </svg>
  );
}

function CiudadFondo() {
  // En celular los edificios suben más (más fondo); en computadora quedan como horizonte bajo el zorro.
  return (
    <div
      className="pointer-events-none absolute bottom-0 left-1/2 h-[62%] w-screen -translate-x-1/2 sm:h-[66%] lg:h-[46%]"
      aria-hidden="true"
    >
      <SiluetaCiudad
        ciudad={CIUDAD_MOVIL}
        viewBox="0 0 560 430"
        className="h-full w-full lg:hidden"
      />
      <SiluetaCiudad
        ciudad={CIUDAD_ESCRITORIO}
        viewBox="0 0 1920 400"
        className="hidden h-full w-full lg:block"
      />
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
          <h1 className="text-4xl leading-tight font-semibold text-paper lg:text-6xl">
            Cada talento tiene <span className="text-orange">su lugar.</span>
          </h1>
          <p className="text-lg text-sky-200 lg:max-w-lg lg:text-xl">
            Mira cuántas vacantes hay cerca de ti, sin crear cuenta. Luego armas tu CV gratis en 5
            minutos.
          </p>
        </div>

        {/* Celular: el zorro centrado sobre la ciudad. Computadora: el zorro grande a la derecha. */}
        <div className="flex items-center justify-center py-6 lg:col-start-2 lg:row-span-3 lg:row-start-2">
          <Zorro className="w-40 sm:w-48 lg:w-80" />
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
