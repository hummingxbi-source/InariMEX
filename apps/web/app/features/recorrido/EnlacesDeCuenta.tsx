import { Link } from "react-router";

const enlace =
  "inline-flex min-h-11 items-center text-sm text-ink-soft underline underline-offset-4 hover:text-navy";

/** Al final del Inicio: su cuenta (contraseña, correos, datos y borrarla, D-119) y la ayuda. */
export function EnlacesDeCuenta() {
  return (
    <nav aria-label="Cuenta y ayuda" className="flex justify-center gap-6">
      <Link to="/cuenta" className={enlace}>
        Mi cuenta
      </Link>
      <Link to="/ayuda" className={enlace}>
        Preguntas frecuentes
      </Link>
    </nav>
  );
}
