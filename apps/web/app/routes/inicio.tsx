import { clasesBoton, Logo } from "@inarimex/ui";
import { useState } from "react";
import { Link, redirect } from "react-router";
import { destinoTrasEntrar } from "../../server/dominios/plataforma";
import { obtenerSesion } from "../../server/nucleo";
import { Estrellas, PaisajeVolcanes, ZorroQueCae } from "../features/recorrido/Paisaje";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "../features/recorrido/PantallaDeCarga";
import type { Route } from "./+types/inicio";

// Bienvenida: primera pantalla de la app instalada (prospecto docs/pantallas/m1-pwa-candidato.png).
// Sin sesión: crear cuenta o entrar. Con sesión: directo a su inicio.
// Ruta de C (D-009 en docs/DECISIONES.md): la hizo A con el visto bueno de C.
//
// NOTA (demo-luis-11-dic-diseno, D-035): de fondo van los volcanes de noche de inarimex.com
// (el paisaje de la marca, IDENTIDAD.md) en lugar de la ciudad. El zorro cae del cielo y se queda
// sobre el pasto. Pendiente el OK de Curiel antes de pasar a main.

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
    <main className="fondo-oscuro relative flex min-h-dvh flex-col overflow-hidden bg-navy-900 px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-16">
      {conCarga && <PantallaDeCarga />}
      <Estrellas />
      <PaisajeVolcanes className="h-[46%] object-[72%_100%] lg:h-[46%] lg:object-top" />
      <div
        className={`relative z-10 mx-auto grid w-full max-w-md flex-1 grid-cols-1 grid-rows-[auto_auto_1fr_auto] lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:gap-x-20 lg:px-6 ${conCarga ? "entrada-tras-carga" : "entrada-pantalla"}`}
      >
        <Logo fondo="oscuro" className="text-3xl lg:col-span-2" />

        <div className="mt-[11vh] flex flex-col gap-3 lg:col-start-1 lg:row-start-2 lg:mt-[12vh]">
          <h1 className="text-3xl leading-tight font-semibold text-paper lg:text-6xl">
            Cada talento tiene <span className="text-orange">su lugar.</span>
          </h1>
          <p className="text-lg text-sky-200 lg:max-w-lg lg:text-xl">
            Mira cuántas vacantes hay cerca de ti, sin crear cuenta. Luego armas tu CV gratis en 5
            minutos.
          </p>
        </div>

        {/* El zorro cae del cielo y se queda parado en el pasto, frente a los volcanes. */}
        <div className="flex items-end justify-center pb-4 lg:col-start-2 lg:row-span-3 lg:row-start-2 lg:pb-[5vh]">
          <ZorroQueCae className="w-32 sm:w-40 lg:w-64" />
        </div>

        <div className="flex flex-col gap-3 lg:col-start-1 lg:row-start-3 lg:mt-8 lg:max-w-md lg:self-start">
          {/* Primero ves lo que hay (sin cuenta) y luego te registras, como en Duolingo. */}
          <Link to="/vacantes-cerca" className={`${clasesBoton("principal", true)} boton-toque`}>
            Ver vacantes cerca de mí
          </Link>
          <Link
            to="/entrar"
            className="boton-toque inline-flex min-h-11 items-center justify-center rounded-campo border border-sky-300 bg-navy-900 px-5 font-semibold text-paper hover:bg-navy-deep"
          >
            Ya tengo cuenta
          </Link>
          <Link
            to="/registro?rol=empresa"
            className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-paper underline-offset-4 hover:underline"
          >
            ¿Buscas personal? Registra tu empresa
          </Link>
        </div>
      </div>
    </main>
  );
}
