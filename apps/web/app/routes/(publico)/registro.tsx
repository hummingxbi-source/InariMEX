import {
  esquemaBusquedaPrevia,
  esquemaConfirmarCodigo,
  esquemaReenviarConfirmacion,
  esquemaRegistro,
} from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla } from "@inarimex/ui";
import { useEffect, useState } from "react";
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
import { abrirSesion } from "../../abrir-sesion.server";
import { MarcoAcceso } from "../../features/auth/MarcoAcceso";
import { RevisaTuCorreo } from "../../features/auth/RevisaTuCorreo";
import { Turnstile } from "../../features/auth/Turnstile";
import { TEXTO_SECTOR } from "../../features/primeros-pasos/puestos";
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
    const acceso = servicioDeAcceso(env, new URL(request.url).origin);

    // Código de 6 números del correo: confirma y entra sin salir de la app.
    if (formulario.intento === "codigo") {
      const datos = validar(esquemaConfirmarCodigo, formulario);
      const sesion = await acceso.confirmarConCodigo(datos, ipDe(request));
      // El candidato sigue directo a su CV (ya trae lo que buscó); la empresa, a su inicio.
      const destino =
        sesion.rol === "candidato" ? "/candidato/cv/datos" : destinoTrasEntrar(sesion.rol);
      return redirect(destino, {
        headers: await abrirSesion(request, sesion, env),
      });
    }

    if (formulario.intento === "reenviar") {
      const datos = validar(esquemaReenviarConfirmacion, formulario);
      await acceso.reenviarConfirmacion(datos, ipDe(request));
      return { enviadoA: datos.correo, reenviado: Date.now() };
    }

    const datos = validar(esquemaRegistro, {
      ...formulario,
      tokenHumano: formulario["cf-turnstile-response"] ?? "",
    });
    await acceso.registrar(datos, ipDe(request));
    return { enviadoA: datos.correo, reenviado: 0 };
  } catch (error) {
    return errorDeFormulario(error);
  }
}

const opcionesDeRol = [
  { valor: "candidato", titulo: "Busco empleo", texto: "Arma tu CV y postúlate en un clic." },
  { valor: "empresa", titulo: "Busco personal", texto: "Publica vacantes y recibe postulantes." },
] as const;

export default function Registro({ loaderData, actionData }: Route.ComponentProps) {
  const navegacion = useNavigation();
  const enviando = navegacion.state === "submitting" && !navegacion.formData?.get("intento");
  const [parametros] = useSearchParams();
  const rolInicial = parametros.get("rol") === "empresa" ? "empresa" : "candidato";
  // Lo que eligió en "Vacantes cerca de ti" (si viene de ahí): ya no preguntamos el rol.
  const leida = esquemaBusquedaPrevia.safeParse(Object.fromEntries(parametros));
  const busqueda = rolInicial === "candidato" && leida.success ? leida.data : null;

  // A qué correo se mandó el código. Se queda aunque el código venga mal.
  const [enviadoA, setEnviadoA] = useState<string | null>(null);
  useEffect(() => {
    if (actionData && "enviadoA" in actionData) setEnviadoA(actionData.enviadoA);
  }, [actionData]);

  if (enviadoA) {
    const campos = (actionData && "campos" in actionData && actionData.campos) || {};
    const errorGeneral = actionData && "error" in actionData ? actionData.error : undefined;
    return (
      <MarcoAcceso>
        <RevisaTuCorreo
          correo={enviadoA}
          errorCodigo={campos.codigo ?? campos.correo}
          error={campos.codigo ? undefined : errorGeneral}
          reenviado={Boolean(actionData && "reenviado" in actionData && actionData.reenviado)}
          corregir={`/registro?${parametros.toString()}`}
        />
      </MarcoAcceso>
    );
  }

  const error = actionData && "error" in actionData ? actionData.error : undefined;
  const campos = (actionData && "campos" in actionData && actionData.campos) || {};

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">
          {busqueda ? "Guarda tu búsqueda" : "Crea tu cuenta"}
        </h1>
        <p className="text-lg text-ink-soft">
          {busqueda
            ? "Con tu cuenta te postulas en un clic y te aviso cuando salga algo para ti."
            : "Es gratis y toma un minuto."}
        </p>
      </header>

      {busqueda && (
        <div className="flex items-center justify-between gap-3 rounded-tarjeta border border-mist bg-paper-2 px-4 py-3">
          <div className="flex min-w-0 flex-col">
            <span className="text-sm text-ink-muted">Buscas</span>
            <span className="truncate font-semibold text-navy">
              {[busqueda.puesto || TEXTO_SECTOR[busqueda.sector].titulo, busqueda.municipio]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          <Link
            to={`/vacantes-cerca?${new URLSearchParams({ ...busqueda, editar: "1" })}`}
            className="-my-2 inline-flex min-h-11 shrink-0 items-center text-sm text-sky-600 underline-offset-4 hover:underline"
          >
            Cambiar
          </Link>
        </div>
      )}

      <Form method="post" noValidate className="flex flex-col gap-5">
        {error && <Aviso tono="error">{error}</Aviso>}

        {busqueda && (
          <>
            <input type="hidden" name="rol" value="candidato" />
            <input type="hidden" name="busquedaSector" value={busqueda.sector} />
            <input type="hidden" name="busquedaPuesto" value={busqueda.puesto} />
            <input type="hidden" name="busquedaMunicipio" value={busqueda.municipio} />
          </>
        )}

        {!busqueda && (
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
              <p id="error-rol" className="text-sm font-semibold text-orange-texto">
                {campos.rol}
              </p>
            )}
          </fieldset>
        )}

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
          ayuda="Usa al menos 10 caracteres. Una frase corta es fácil de recordar."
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
            <p id="error-legales" className="text-sm font-semibold text-orange-texto">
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
            <p id="error-edad" className="text-sm font-semibold text-orange-texto">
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
          {busqueda ? "Crear cuenta y seguir" : "Crear mi cuenta"}
        </Boton>
      </Form>

      <footer className="flex flex-wrap items-center gap-2 border-t border-mist pt-6">
        <p className="text-ink-soft">¿Ya tienes cuenta?</p>
        <Link
          to="/entrar"
          className="inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline"
        >
          Inicia sesión
        </Link>
      </footer>
    </MarcoAcceso>
  );
}
