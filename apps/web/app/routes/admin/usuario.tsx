import { esquemaBorrarOtraCuenta, esquemaEstadoCuenta } from "@inarimex/esquemas";
import { Aviso, Boton, Casilla, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import {
  servicioDeCuentas,
  servicioDePreregistros,
  servicioDeReportes,
} from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import { Reportes } from "../../features/admin/Reportes";
import { fechaHora, NOMBRE_CUENTA, NOMBRE_ROL } from "../../features/admin/textos";
import { AreaTexto } from "../../features/formularios/AreaTexto";
import type { Route } from "./+types/usuario";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
  idDeRuta,
} from "./acceso.server";

// Una cuenta: lo necesario para decidir, suspender o reactivar, y borrar (RF-81).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Cuenta · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export const shouldRevalidate = () => true;

const HECHO: Record<string, string> = {
  suspendido: "Suspendí la cuenta y le avisé del motivo.",
  activo: "La cuenta ya está activa otra vez. Le avisé.",
};

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const id = idDeRuta(params);
    const [{ cuenta, historial }, reportes, numero] = await Promise.all([
      servicioDeCuentas(sesion, env).ver(id),
      servicioDeReportes(sesion, env).deCandidato(id),
      servicioDePreregistros(sesion, env).numeroDe(id),
    ]);
    const hecho = HECHO[new URL(request.url).searchParams.get("hecho") ?? ""] ?? null;
    return data({ cuenta, historial, reportes, numero, hecho }, { headers: encabezados });
  } catch (error) {
    return errorDeCarga(error);
  }
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  let intento = "";
  try {
    verificarOrigen(request);
    const acceso = await entrarComoAdmin(request, env);
    encabezados = acceso.encabezados;
    const id = idDeRuta(params);
    const servicio = servicioDeCuentas(acceso.sesion, env);
    const formulario = datosDeFormulario(await request.formData());
    intento = String(formulario.intento ?? "");

    if (intento === "estado") {
      const cambio = validar(esquemaEstadoCuenta, formulario);
      await servicio.cambiarEstado(id, cambio);
      return redirect(`/admin/usuarios/${id}?hecho=${cambio.estado}`, { headers: encabezados });
    }
    if (intento === "borrar") {
      await servicio.borrar(id, validar(esquemaBorrarOtraCuenta, formulario).nota);
      return redirect("/admin/usuarios?hecho=borrada", { headers: encabezados });
    }
    throw new EntradaInvalida({ formulario: "No reconocemos esa acción" });
  } catch (error) {
    const r = errorConEncabezados(error, encabezados);
    return data({ ...r.data, intento }, r.init ?? undefined);
  }
}

const PUESTO: Record<string, string> = {
  dueno: "Dueño",
  encargado: "Encargado",
  reclutador: "Reclutador",
};

const AYUDA_MOTIVO =
  "La persona lo va a leer y se queda en la bitácora. No digas quién la reportó ni pongas datos personales.";

export default function CuentaDeUsuario({ loaderData, actionData }: Route.ComponentProps) {
  const { cuenta, historial, reportes, numero, hecho } = loaderData;
  const navegacion = useNavigation();
  const enCurso = navegacion.formData?.get("intento");
  const errores = (intento: string) => (actionData?.intento === intento ? actionData : undefined);
  const deEstado = errores("estado");
  const deBorrar = errores("borrar");
  const suspendida = cuenta.estado === "suspendido";
  const filas: [string, string][] = [
    ["Correo", `${cuenta.correo}${cuenta.correoConfirmado ? "" : " (sin confirmar)"}`],
    ["Cuenta creada", fechaHora(cuenta.creadaEn)],
    ["Última vez que entró", cuenta.ultimaEntrada ? fechaHora(cuenta.ultimaEntrada) : "Nunca"],
    ...(cuenta.rol === "candidato"
      ? [["Postulaciones", String(cuenta.postulaciones)] as [string, string]]
      : []),
    ...(numero ? [["Pre-registro", `Número ${numero}`] as [string, string]] : []),
  ];

  return (
    <MarcoAdmin
      titulo={cuenta.nombre ?? cuenta.correo}
      detalle={`${NOMBRE_ROL[cuenta.rol]} · ${NOMBRE_CUENTA[cuenta.estado]}`}
      regresar={{ a: "/admin/usuarios", texto: "Cuentas" }}
    >
      {hecho && !actionData && <Aviso tono="exito">{hecho}</Aviso>}
      <Tarjeta>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {filas.map(([nombre, valor]) => (
            <div key={nombre} className="min-w-0">
              <dt className="text-sm text-ink-muted">{nombre}</dt>
              <dd className="font-medium break-words text-navy">{valor}</dd>
            </div>
          ))}
          {cuenta.empresa && (
            <div className="min-w-0">
              <dt className="text-sm text-ink-muted">Empresa</dt>
              <dd className="break-words text-navy">
                <Link
                  to={`/admin/empresas/${cuenta.empresa.id}`}
                  className="inline-flex min-h-11 items-center text-sky-600 underline underline-offset-4"
                >
                  {cuenta.empresa.nombre}
                </Link>
                {` · ${PUESTO[cuenta.empresa.puesto] ?? cuenta.empresa.puesto}`}
              </dd>
            </div>
          )}
        </dl>
      </Tarjeta>

      <Reportes lista={reportes} />

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">
          {suspendida ? "Reactivar la cuenta" : "Suspender la cuenta"}
        </h2>
        <p className="text-ink-soft">
          {suspendida
            ? "Podrá entrar otra vez y todo sigue como lo dejó."
            : `Se le cierra la sesión y ya no puede entrar. ${cuenta.rol === "candidato" ? "Su CV y sus postulaciones" : "Sus datos"} se quedan.`}
        </p>
        {!suspendida && cuenta.empresa && (
          <p className="text-ink-soft">
            {cuenta.unicoDueno
              ? "Es la única persona dueña: nadie más podrá administrar la empresa. "
              : ""}
            Sus vacantes siguen publicadas. Si el problema es la empresa, suspéndela a ella.
          </p>
        )}
        <Form
          key={`${cuenta.estado}-${historial[0]?.id}`}
          method="post"
          noValidate
          className="flex flex-col items-start gap-5 [&>*]:w-full"
        >
          {deEstado?.error && !deEstado.campos?.nota && (
            <Aviso tono="error">{deEstado.error}</Aviso>
          )}
          <input type="hidden" name="intento" value="estado" />
          <input type="hidden" name="estado" value={suspendida ? "activo" : "suspendido"} />
          <AreaTexto
            etiqueta="Motivo"
            ayuda={AYUDA_MOTIVO}
            name="nota"
            rows={2}
            maximo={500}
            error={deEstado?.campos?.nota}
          />
          <Boton type="submit" cargando={enCurso === "estado"}>
            {suspendida ? "Reactivar" : "Suspender"}
          </Boton>
        </Form>
      </section>

      <details
        open={!!deBorrar}
        className="rounded-tarjeta border border-mist bg-paper-2 p-4 sm:px-6"
      >
        <summary className="min-h-11 cursor-pointer content-center font-semibold text-navy">
          Borrar la cuenta
        </summary>
        {cuenta.unicoDueno ? (
          <p className="mt-3 text-ink-soft">
            No se puede: es la única persona dueña de su empresa. Primero tiene que quedar otra.
          </p>
        ) : (
          <Form
            method="post"
            noValidate
            className="mt-3 flex flex-col items-start gap-5 [&>*]:w-full"
          >
            <p className="text-ink-soft">
              {cuenta.rol === "candidato"
                ? "Se borran su CV, su foto y sus postulaciones. No se puede deshacer."
                : "Sale del equipo de su empresa y se borran sus datos. No se puede deshacer."}
            </p>
            {deBorrar?.error && !deBorrar.campos?.nota && !deBorrar.campos?.confirmo && (
              <Aviso tono="error">{deBorrar.error}</Aviso>
            )}
            <input type="hidden" name="intento" value="borrar" />
            <AreaTexto
              etiqueta="Motivo"
              ayuda={AYUDA_MOTIVO}
              name="nota"
              rows={2}
              maximo={500}
              error={deBorrar?.campos?.nota}
            />
            <div className="flex flex-col gap-1">
              <Casilla name="confirmo" etiqueta="Entiendo que no se puede recuperar" />
              {deBorrar?.campos?.confirmo && (
                <p className="text-sm font-semibold text-orange-texto">
                  {deBorrar.campos.confirmo}
                </p>
              )}
            </div>
            <Boton type="submit" variante="contorno" cargando={enCurso === "borrar"}>
              Borrar para siempre
            </Boton>
          </Form>
        )}
      </details>

      {historial.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Historial</h2>
          <ul className="flex flex-col divide-y divide-mist">
            {historial.map((h) => (
              <li key={h.id} className="py-3">
                <p className="font-medium text-navy">
                  {h.estado === "suspendido" ? "Se suspendió" : "Se reactivó"}
                </p>
                {h.motivo && <p className="break-words text-ink-soft">{h.motivo}</p>}
                <p className="text-sm text-ink-muted">{fechaHora(h.fecha)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link
        to={`/admin/bitacora?sobre=${cuenta.id}`}
        className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
      >
        Ver su actividad en la bitácora
      </Link>
    </MarcoAdmin>
  );
}
