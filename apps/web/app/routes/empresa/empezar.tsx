import { Aviso, Boton, IconoFlecha, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import {
  servicioDeEmpresa,
  servicioDeEquipo,
  servicioDeVerificacion,
} from "../../../server/dominios/empresa";
import { datosDeFormulario, verificarOrigen } from "../../../server/nucleo";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import { NOMBRE_ROL } from "../../features/registro-empresa/RolYSucursales";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import type { Route } from "./+types/empezar";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  idDeEquipo,
} from "./acceso.server";

// RF-110 · Primer ingreso. Si la invitaron, entra directo (camino 3); si no, una sola pregunta decide
// las pantallas que siguen (D-051, D-054) o pide acceso a una empresa que ya existe (camino 5). La
// respuesta no se guarda: si alguien se equivoca, agrega otra sucursal sin volver a registrarse.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Empecemos · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  if (await servicioDeEmpresa(sesion, env).obtenerMia(usuario.id)) {
    throw redirect("/empresa", { headers: encabezados });
  }
  const [conIdentificacion, entradas] = await Promise.all([
    servicioDeVerificacion(sesion, env).pideIdentificacion(),
    servicioDeEquipo(sesion, env).misEntradas(),
  ]);
  return data({ conIdentificacion, ...entradas }, { headers: encabezados });
}

/** Aceptar una invitación. La base revisa que sea para el correo de esta cuenta. */
export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const id = idDeEquipo(datosDeFormulario(await request.formData()).invitacion);
    await servicioDeEquipo(acceso.sesion, env).aceptarInvitacion(id);
    return redirect("/empresa", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const OPCIONES = [
  {
    valor: "una",
    titulo: "Solo una",
    texto: "Un restaurante, una clínica o una escuela, aunque sea parte de una cadena.",
  },
  {
    valor: "varias",
    titulo: "Varias",
    texto: "Llevas la contratación de dos o más sucursales de la misma empresa.",
  },
] as const;

export default function Empezar({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { invitaciones, solicitud } = loaderData;

  if (invitaciones.length > 0) {
    return (
      <MarcoEmpresa>
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-navy sm:text-3xl">Te están esperando</h1>
          <p className="text-ink-soft">Acepta la invitación y entras directo, sin más datos.</p>
        </header>
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        {invitaciones.map((i, n) => (
          <Tarjeta key={i.id} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-semibold text-navy">{i.empresa}</h2>
              <p className="text-ink-soft">
                {NOMBRE_ROL[i.rol]}
                {i.sucursal && ` · ${i.sucursal}`}
              </p>
            </div>
            <Form method="post">
              <input type="hidden" name="invitacion" value={i.id} />
              <Boton
                type="submit"
                variante={n === 0 ? "principal" : "contorno"}
                anchoCompleto
                disabled={enviando}
              >
                Aceptar invitación
              </Boton>
            </Form>
          </Tarjeta>
        ))}
        <Link
          to="/empresa/perfil?sucursales=una"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline-offset-4 hover:underline"
        >
          Prefiero registrar otra empresa
        </Link>
      </MarcoEmpresa>
    );
  }

  return (
    <MarcoEmpresa>
      {solicitud?.estado === "pendiente" ? (
        <Aviso tono="info" titulo={`Pediste acceso a ${solicitud.empresa}`}>
          En cuanto te acepten, entras con esta misma cuenta. Si tardan, avísale a quien la
          administra.
        </Aviso>
      ) : solicitud?.estado === "rechazada" ? (
        <Aviso tono="atencion" titulo={`${solicitud.empresa} no aceptó tu solicitud`}>
          Habla con quien administra la cuenta, o registra tu empresa.
        </Aviso>
      ) : (
        <NotaZorro>
          Te doy la bienvenida a InariMex. En unos minutos dejamos lista tu empresa.
        </NotaZorro>
      )}
      <PasoRegistro
        paso="sucursales"
        conIdentificacion={loaderData.conIdentificacion}
        descripcion="Cuenta solo las que tú vas a manejar. Puedes agregar más después."
      />
      <ul className="flex flex-col gap-3">
        {OPCIONES.map((o) => (
          <li key={o.valor}>
            <Link
              to={`/empresa/perfil?sucursales=${o.valor}`}
              className="flex items-center gap-4 rounded-tarjeta border border-mist bg-paper-2 p-5 hover:border-navy focus-visible:outline-3 focus-visible:outline-sky-500"
            >
              <span className="flex flex-1 flex-col gap-1">
                <span className="text-lg font-semibold text-navy">{o.titulo}</span>
                <span className="text-ink-soft">{o.texto}</span>
              </span>
              <IconoFlecha tamano={20} className="shrink-0 text-sky-600" />
            </Link>
          </li>
        ))}
      </ul>
      {solicitud?.estado !== "pendiente" && (
        <Link
          to="/empresa/acceso"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline-offset-4 hover:underline"
        >
          Mi empresa ya está en InariMex
        </Link>
      )}
    </MarcoEmpresa>
  );
}
