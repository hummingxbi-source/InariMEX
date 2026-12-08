import { esquemaRegistro } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla } from "@inarimex/ui";
import { Form, Link, redirect, useNavigation, useSearchParams } from "react-router";
import { destinoTrasEntrar, servicioDeAcceso } from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  errorDeFormulario,
  ipDe,
  leerEntorno,
  obtenerSesion,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoAcceso } from "../../features/auth/MarcoAcceso";
import { Turnstile } from "../../features/auth/Turnstile";
import type { Route } from "./+types/registro";

// Registro base (RF-01, RF-02): cuenta, rol y consentimientos. Los datos propios de candidato
// (celular, municipio) y de empresa (nombre comercial, sector…) los piden A y B después.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Crea tu cuenta · InariMex" }];
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion } = await obtenerSesion(request, env);
  if (sesion) throw redirect(destinoTrasEntrar(sesion.rol));
  return { llaveTurnstile: leerEntorno(env).TURNSTILE_LLAVE_SITIO };
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  try {
    verificarOrigen(request);
    const formulario = datosDeFormulario(await request.formData());
    const datos = validar(esquemaRegistro, {
      ...formulario,
      tokenHumano: formulario["cf-turnstile-response"] ?? "",
    });
    await servicioDeAcceso(env, new URL(request.url).origin).registrar(datos, ipDe(request));
    return { enviadoA: datos.correo };
  } catch (error) {
    return errorDeFormulario(error);
  }
}

const opcionesDeRol = [
  { valor: "candidato", titulo: "Busco empleo", texto: "Arma tu CV y postúlate en un clic." },
  { valor: "empresa", titulo: "Busco personal", texto: "Publica vacantes y recibe postulantes." },
] as const;

export default function Registro({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const [parametros] = useSearchParams();
  const rolInicial = parametros.get("rol") === "empresa" ? "empresa" : "candidato";

  if (actionData && "enviadoA" in actionData) {
    return (
      <MarcoAcceso>
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold">Revisa tu correo</h1>
          <p className="text-lg text-ink-soft">
            Te enviamos un enlace a <strong className="text-navy">{actionData.enviadoA}</strong>{" "}
            para confirmar tu cuenta. Puede tardar un par de minutos; revisa también la carpeta de
            spam.
          </p>
        </header>
        <Aviso tono="info">Si ya tenías cuenta con ese correo, mejor inicia sesión.</Aviso>
        <Link to="/entrar" className="text-sky-600 underline-offset-4 hover:underline">
          Ir a iniciar sesión
        </Link>
      </MarcoAcceso>
    );
  }

  const error = actionData && "error" in actionData ? actionData.error : undefined;
  const campos = (actionData && "campos" in actionData && actionData.campos) || {};

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Crea tu cuenta</h1>
        <p className="text-lg text-ink-soft">Es gratis y toma un minuto.</p>
      </header>

      <Form method="post" noValidate className="flex flex-col gap-5">
        {error && <Aviso tono="error">{error}</Aviso>}

        <fieldset
          className="flex flex-col gap-2"
          aria-describedby={campos.rol ? "error-rol" : undefined}
        >
          <legend className="mb-2 text-base font-medium">¿Qué buscas?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {opcionesDeRol.map((opcion) => (
              <label
                key={opcion.valor}
                className="flex cursor-pointer gap-3 rounded-campo border border-mist bg-paper-2 p-4 has-checked:border-navy has-checked:bg-sky-100 has-focus-visible:outline-3 has-focus-visible:outline-sky-500"
              >
                <input
                  type="radio"
                  name="rol"
                  value={opcion.valor}
                  defaultChecked={opcion.valor === rolInicial}
                  className="mt-1 size-5 shrink-0 accent-navy focus-visible:outline-none"
                />
                <span className="flex flex-col gap-1">
                  <span className="font-semibold">{opcion.titulo}</span>
                  <span className="text-sm text-ink-soft">{opcion.texto}</span>
                </span>
              </label>
            ))}
          </div>
          {campos.rol && (
            <p id="error-rol" className="text-sm text-no-cumple">
              {campos.rol}
            </p>
          )}
        </fieldset>

        <Campo
          etiqueta="Tu nombre"
          name="nombre"
          autoComplete="name"
          required
          maxLength={120}
          error={campos.nombre}
        />
        <Campo
          etiqueta="Correo"
          name="correo"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          error={campos.correo}
        />
        <Campo
          etiqueta="Contraseña"
          name="contrasena"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          ayuda="Usa al menos 10 caracteres."
          error={campos.contrasena}
        />

        <div className="flex flex-col gap-1">
          <Casilla
            name="aceptaLegales"
            aria-invalid={campos.aceptaLegales ? true : undefined}
            aria-describedby={campos.aceptaLegales ? "error-legales" : undefined}
            etiqueta="Acepto el Aviso de privacidad y los Términos"
          />
          {campos.aceptaLegales && (
            <p id="error-legales" className="text-sm text-no-cumple">
              {campos.aceptaLegales}
            </p>
          )}
          <Casilla
            name="mayorDeEdad"
            aria-invalid={campos.mayorDeEdad ? true : undefined}
            aria-describedby={campos.mayorDeEdad ? "error-edad" : undefined}
            etiqueta="Soy mayor de 18 años"
          />
          {campos.mayorDeEdad && (
            <p id="error-edad" className="text-sm text-no-cumple">
              {campos.mayorDeEdad}
            </p>
          )}
        </div>

        <Turnstile
          llave={loaderData.llaveTurnstile}
          reiniciarCon={actionData}
          error={campos.tokenHumano}
        />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Crear mi cuenta
        </Boton>
      </Form>

      <footer className="flex flex-wrap items-center gap-2 border-t border-mist pt-6">
        <p className="text-ink-soft">¿Ya tienes cuenta?</p>
        <Link to="/entrar" className="text-sky-600 underline-offset-4 hover:underline">
          Inicia sesión
        </Link>
      </footer>
    </MarcoAcceso>
  );
}
