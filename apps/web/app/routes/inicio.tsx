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
    <main className="fondo-oscuro flex min-h-dvh flex-col bg-navy-900 px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-16">
      {conCarga && <PantallaDeCarga />}
      <div
        className={`mx-auto flex w-full max-w-md flex-1 flex-col ${conCarga ? "entrada-tras-carga" : "entrada-pantalla"}`}
      >
        <Logo fondo="oscuro" className="text-3xl" />

        <div className="flex flex-1 items-center justify-center py-6">
          <Zorro className="w-32 sm:w-44" />
        </div>

        <div className="flex flex-col gap-3">
          <h1 className="text-3xl leading-tight font-semibold text-paper">
            Cada talento tiene <span className="text-orange">su lugar.</span>
          </h1>
          <p className="text-lg text-sky-200">
            Mira cuántas vacantes hay cerca de ti, sin crear cuenta. Luego armas tu CV gratis en 5
            minutos.
          </p>
        </div>

        <div className="mt-8 flex flex-col gap-3">
          {/* Primero ves lo que hay (sin cuenta) y luego te registras, como en Duolingo. */}
          <Link to="/vacantes-cerca" className={`${clasesBoton("principal", true)} boton-toque`}>
            Ver vacantes cerca de mí
          </Link>
          <Link
            to="/entrar"
            className="boton-toque inline-flex min-h-11 items-center justify-center rounded-campo border border-navy-700 px-5 font-semibold text-paper hover:bg-navy-deep"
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
