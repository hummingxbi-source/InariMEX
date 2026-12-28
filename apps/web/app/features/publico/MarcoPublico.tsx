import { Logo } from "@inarimex/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";

export const ENLACE =
  "inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline";

/** Marco de las páginas que se leen sin cuenta: logo, "Entrar" y, abajo, las otras páginas públicas. */
export function MarcoPublico({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-mist bg-paper-2">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-2 lg:max-w-5xl">
          <Link to="/" aria-label="InariMex, inicio" className="flex min-h-11 items-center">
            <Logo />
          </Link>
          <Link to="/entrar" className={ENLACE}>
            Entrar
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-8 lg:max-w-5xl">
        {children}
      </main>
      <footer className="border-t border-mist">
        <nav
          aria-label="Más de InariMex"
          className="mx-auto flex max-w-2xl flex-wrap gap-x-6 px-4 py-4 lg:max-w-5xl"
        >
          <Link to="/empleos" className={ENLACE}>
            Empleos
          </Link>
          <Link to="/ayuda" className={ENLACE}>
            Preguntas frecuentes
          </Link>
        </nav>
      </footer>
    </div>
  );
}
