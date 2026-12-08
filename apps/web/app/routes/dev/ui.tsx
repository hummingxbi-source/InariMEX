import {
  Aviso,
  Boton,
  Campo,
  Casilla,
  IconoAlerta,
  IconoCerrar,
  IconoFlecha,
  IconoInfo,
  IconoListo,
  IconoOjo,
  IconoOjoCerrado,
  IconoRegresar,
  Logo,
  Tarjeta,
} from "@inarimex/ui";
import type { Route } from "./+types/ui";

// Muestrario del sistema de diseño. Solo en local y staging.
export function loader({ context }: Route.LoaderArgs) {
  if (context.cloudflare.env.AMBIENTE === "produccion") {
    throw new Response("No encontrado", { status: 404 });
  }
  return null;
}

export function meta(_: Route.MetaArgs) {
  return [{ title: "Sistema de diseño · InariMex" }, { name: "robots", content: "noindex" }];
}

const colores = [
  ["navy-900", "bg-navy-900"],
  ["navy-deep", "bg-navy-deep"],
  ["navy", "bg-navy"],
  ["navy-700", "bg-navy-700"],
  ["sky-600", "bg-sky-600"],
  ["sky-500", "bg-sky-500"],
  ["sky-300", "bg-sky-300"],
  ["sky-100", "bg-sky-100"],
  ["orange", "bg-orange"],
  ["orange-texto", "bg-orange-texto"],
  ["orange-300", "bg-orange-300"],
  ["orange-100", "bg-orange-100"],
  ["paper", "bg-paper"],
  ["paper-2", "bg-paper-2"],
  ["mist", "bg-mist"],
  ["cumple", "bg-cumple"],
  ["no-cumple", "bg-no-cumple"],
] as const;

const iconos = [
  ["Ojo", IconoOjo],
  ["OjoCerrado", IconoOjoCerrado],
  ["Alerta", IconoAlerta],
  ["Info", IconoInfo],
  ["Listo", IconoListo],
  ["Cerrar", IconoCerrar],
  ["Flecha", IconoFlecha],
  ["Regresar", IconoRegresar],
] as const;

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

export default function MuestrarioUi() {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-10 px-5 py-10 sm:px-8">
      <header className="flex flex-col gap-2">
        <Logo />
        <h1 className="text-2xl font-semibold">Sistema de diseño</h1>
        <p className="text-ink-soft">
          Tokens y componentes base de <code>packages/ui</code>. Fuente: REQUERIMIENTOS, sección 9.
        </p>
      </header>

      <Seccion titulo="Colores">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {colores.map(([nombre, clase]) => (
            <li key={nombre} className="flex items-center gap-3 text-sm">
              <span className={`size-10 shrink-0 rounded-campo border border-mist ${clase}`} />
              {nombre}
            </li>
          ))}
        </ul>
      </Seccion>

      <Seccion titulo="Tipografía">
        <div className="flex flex-col gap-1">
          <p className="text-4xl font-semibold">64 · Título grande</p>
          <p className="text-3xl font-semibold">40 · Título</p>
          <p className="text-2xl font-semibold">28 · Encabezado</p>
          <p className="text-xl font-medium">22 · Subtítulo</p>
          <p className="text-lg">18 · Texto destacado</p>
          <p className="text-base">16 · Texto normal</p>
          <p className="text-sm text-ink-soft">14 · Texto de apoyo</p>
          <p className="text-xs text-ink-muted">12 · Notas</p>
          <p className="text-orange-texto">Texto naranja sobre claro</p>
        </div>
      </Seccion>

      <Seccion titulo="Botones">
        <div className="flex flex-wrap items-center gap-3">
          <Boton>Postularme</Boton>
          <Boton variante="secundario">Crear cuenta gratis</Boton>
          <Boton variante="contorno">Enviarme un enlace</Boton>
          <Boton variante="texto">Olvidé mi contraseña</Boton>
          <Boton cargando>Guardando</Boton>
          <Boton disabled>No disponible</Boton>
        </div>
      </Seccion>

      <Seccion titulo="Formulario">
        <Tarjeta className="flex max-w-md flex-col gap-4">
          <Campo etiqueta="Correo" type="email" placeholder="nombre@correo.com" />
          <Campo etiqueta="Contraseña" type="password" ayuda="Mínimo 10 caracteres." />
          <Campo etiqueta="Celular" inputMode="numeric" error="Te faltan 2 dígitos del celular" />
          <Casilla etiqueta="Recordarme en este dispositivo" />
          <Boton anchoCompleto>Entrar</Boton>
        </Tarjeta>
      </Seccion>

      <Seccion titulo="Avisos">
        <div className="flex max-w-xl flex-col gap-3">
          <Aviso titulo="Sin conexión">Lo que hagas se guardará.</Aviso>
          <Aviso tono="exito" titulo="Cumple">
            Respondió como esperabas.
          </Aviso>
          <Aviso tono="atencion" titulo="Tu vacante vence en 3 días" />
          <Aviso tono="error" titulo="No pudimos guardar">
            Revisa tu conexión e intenta de nuevo.
          </Aviso>
        </div>
      </Seccion>

      <Seccion titulo="Íconos propios">
        <ul className="flex flex-wrap gap-5">
          {iconos.map(([nombre, Icono]) => (
            <li key={nombre} className="flex flex-col items-center gap-1 text-xs text-ink-muted">
              <Icono className="text-navy" />
              {nombre}
            </li>
          ))}
        </ul>
      </Seccion>
    </main>
  );
}
