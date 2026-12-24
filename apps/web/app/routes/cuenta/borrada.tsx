import { useEffect } from "react";
import { Link } from "react-router";
import { MarcoAcceso } from "../../features/auth/MarcoAcceso";
import type { Route } from "./+types/borrada";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Tu cuenta se borró · InariMex" }, { name: "robots", content: "noindex" }];
}

export default function CuentaBorrada() {
  // El celular recuerda el último correo y qué postulaciones ya se vieron: tampoco se quedan.
  useEffect(() => {
    try {
      for (const llave of Object.keys(localStorage)) {
        if (llave.startsWith("inarimex")) localStorage.removeItem(llave);
      }
    } catch {
      // Sin acceso al almacenamiento no hay nada guardado.
    }
  }, []);

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Tu cuenta se borró</h1>
        <p className="text-lg text-ink-soft">
          Borramos tus datos. Si algún día quieres regresar, puedes crear una cuenta nueva.
        </p>
      </header>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline"
      >
        Ir al inicio
      </Link>
    </MarcoAcceso>
  );
}
