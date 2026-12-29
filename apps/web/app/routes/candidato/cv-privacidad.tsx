import { esquemaEmpresaBuscada, esquemaPrivacidad } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { type EmpresaParaOcultar, servicioDeCv } from "../../../server/dominios/candidato";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { cuantasVieronTuCv } from "../../features/cv/privacidad-textos";
import type { Route } from "./+types/cv-privacidad";
import {
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
  privacidadDelCandidato,
} from "./acceso.server";

// "Quién ve mi CV" (D-048, D-190): cuántas empresas lo abrieron, si lo pueden encontrar (RF-14) y a
// cuáles se los oculta. Aquí llega también la respuesta a "¿Sigues buscando?" del Inicio.

const AQUI = "/candidato/cv/privacidad";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Quién ve mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const { empresa } = esquemaEmpresaBuscada.parse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  const cv = await cvDelCandidato(request, env, acceso);
  const privacidad = privacidadDelCandidato(env, acceso);
  const [vieron, ocultas, encontradas] = await Promise.all([
    privacidad.cuantasLoVieron(),
    privacidad.ocultas(),
    privacidad.buscarEmpresas(empresa),
  ]);
  return data(
    { visible: cv.visible, vieron, ocultas, buscada: empresa, encontradas },
    { headers: acceso.encabezados },
  );
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const datos = validar(esquemaPrivacidad, datosDeFormulario(await request.formData()));
    const privacidad = privacidadDelCandidato(env, acceso);
    let regreso = AQUI;
    if (datos.intencion === "visibilidad") {
      await servicioDeCv(acceso.sesion, env).cambiarVisibilidad(acceso.usuario.id, datos.visible);
    } else if (datos.intencion === "ocultar") {
      await privacidad.ocultarA(datos.empresa);
    } else if (datos.intencion === "mostrar") {
      await privacidad.mostrarA(datos.empresa);
    } else {
      const sigue = datos.intencion === "sigo_buscando";
      await privacidad.responderSiBusca(sigue);
      // Con "ya no" se queda aquí: ve cómo quedó y cómo regresarlo.
      if (sigue) regreso = "/candidato";
    }
    return redirect(regreso, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

function Empresa({
  empresa,
  intencion,
  boton,
  etiqueta,
}: {
  empresa: EmpresaParaOcultar;
  intencion: "ocultar" | "mostrar";
  boton: string;
  /** Lo que lee el lector de pantalla: empieza igual que el botón. */
  etiqueta: string;
}) {
  return (
    <li className="flex items-center justify-between gap-3 border-t border-mist pt-2">
      <span className="min-w-0">
        <span className="block font-semibold text-navy">{empresa.nombre}</span>
        <span className="block text-sm text-ink-muted">{empresa.municipio}</span>
      </span>
      <Form method="post" action={AQUI} preventScrollReset>
        <input type="hidden" name="intencion" value={intencion} />
        <input type="hidden" name="empresa" value={empresa.id} />
        <Boton
          type="submit"
          variante={intencion === "ocultar" ? "contorno" : "texto"}
          aria-label={`${etiqueta} ${empresa.nombre}`}
        >
          {boton}
        </Boton>
      </Form>
    </li>
  );
}

export default function QuienVeMiCv({ loaderData, actionData }: Route.ComponentProps) {
  const { visible, vieron, ocultas, buscada, encontradas } = loaderData;
  const navegacion = useNavigation();
  const buscando = navegacion.state === "loading" && navegacion.formMethod === "GET";
  return (
    <MarcoCandidato pestana="cv">
      <Link
        to="/candidato/cv"
        className="inline-flex min-h-11 items-center self-start text-sky-600 hover:underline"
      >
        ← Mi CV
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">Quién ve mi CV</h1>
        <p className="font-semibold text-navy">{cuantasVieronTuCv(vieron)}</p>
        <p className="text-sm text-ink-muted">
          Contamos los últimos 7 días.{vieron > 0 && " No decimos cuáles."}
        </p>
      </header>

      {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

      <Tarjeta className="flex flex-col gap-1">
        <Form method="post" action={AQUI} preventScrollReset>
          <input type="hidden" name="intencion" value="visibilidad" />
          <Casilla
            // Si cambió por otro lado ("Ya no busco"), la casilla se pone al día.
            key={String(visible)}
            etiqueta="Que las empresas me encuentren"
            name="visible"
            defaultChecked={visible}
            onChange={(evento) => evento.currentTarget.form?.requestSubmit()}
          />
        </Form>
        <p className="text-sm text-ink-muted" aria-live="polite">
          {visible
            ? "Las empresas te encuentran cuando buscan personal. No ven tu correo ni tu celular."
            : "Nadie te encuentra. Solo ven tu CV las empresas a las que te postulas."}
        </p>
      </Tarjeta>

      <Tarjeta className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-navy">Ocultar mi CV a una empresa</h2>
          <p className="text-ink-soft">
            Por ejemplo, donde trabajas hoy. No te encuentra en ninguna de sus sucursales y no se
            entera. Si te postulas a una de sus vacantes, sí ve tu CV.
          </p>
        </div>
        <Form method="get" action={AQUI} preventScrollReset className="flex flex-col gap-3">
          <Campo
            // Al ocultar una, la búsqueda se vacía.
            key={buscada}
            etiqueta="Nombre de la empresa"
            name="empresa"
            type="search"
            minLength={2}
            maxLength={60}
            defaultValue={buscada}
            placeholder="Ej. Hospital Jardín"
          />
          <Boton type="submit" cargando={buscando}>
            Buscar
          </Boton>
        </Form>
        <div aria-live="polite">
          {encontradas?.length === 0 && (
            <p className="text-ink-soft">
              No encontré “{buscada}”. Quizá todavía no está en InariMex: búscala otra vez más
              adelante. Si te urge, apaga “Que las empresas me encuentren”.
            </p>
          )}
          {encontradas && encontradas.length > 0 && (
            <ul className="flex flex-col gap-2" aria-label="Empresas que encontré">
              {encontradas.map((e) => (
                <Empresa
                  key={e.id}
                  empresa={e}
                  intencion="ocultar"
                  boton="Ocultar"
                  etiqueta="Ocultar mi CV a"
                />
              ))}
            </ul>
          )}
        </div>
      </Tarjeta>

      {ocultas.length > 0 && (
        <Tarjeta className="flex flex-col gap-3">
          <h2 id="ocultas" className="text-lg font-semibold text-navy">
            No te encuentran
          </h2>
          <ul className="flex flex-col gap-2" aria-labelledby="ocultas">
            {ocultas.map((e) => (
              <Empresa
                key={e.id}
                empresa={e}
                intencion="mostrar"
                boton="Quitar"
                etiqueta="Quitar de la lista a"
              />
            ))}
          </ul>
        </Tarjeta>
      )}
    </MarcoCandidato>
  );
}
