import { clasesBoton, Logo } from "@inarimex/ui";
import { Link } from "react-router";
import type { Route } from "./+types/inicio";

export function meta(_: Route.MetaArgs) {
  return [{ title: "InariMex" }, { name: "description", content: "Cada talento tiene su lugar." }];
}

// Provisional: la entrada real (inicio de sesión) llega con la Parte C de auth.
export default function Inicio() {
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-6 bg-navy-900 px-6 sm:px-16">
      <Logo fondo="oscuro" className="text-3xl" />
      <h1 className="max-w-xl text-3xl font-semibold text-paper sm:text-4xl">
        Cada talento tiene <span className="text-orange">su lugar.</span>
      </h1>
      <p className="max-w-lg text-lg text-sky-200">
        Muy pronto: tu CV, las vacantes, los avisos y la entrevista en un solo lugar.
      </p>
      <Link to="/entrar" className={`${clasesBoton("principal")} self-start`}>
        Entrar
      </Link>
    </main>
  );
}
