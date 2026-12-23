import { esquemaModeracion } from "@inarimex/esquemas";
import { Aviso, Boton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeModeracion } from "../../../server/dominios/plataforma";
import { datosDeFormulario, NoEncontrado, validar, verificarOrigen } from "../../../server/nucleo";
import { ContenidoRevision } from "../../features/admin/ContenidoRevision";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import { NOMBRE_REVISION } from "../../features/admin/textos";
import { AreaTexto } from "../../features/formularios/AreaTexto";
import { Opciones } from "../../features/formularios/Opciones";
import type { Route } from "./+types/revision";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
  idDeEmpresa,
} from "./acceso.server";

// Una vacante que espera publicarse, o un cambio a algo ya aprobado (RF-82, RF-98).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Revisión · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

// También después de un error: si la empresa la cambió, hay que ver lo nuevo para decidir.
export const shouldRevalidate = () => true;

function queRevisar(params: { tipo?: string; id?: string }) {
  if (params.tipo !== "vacante" && params.tipo !== "cambio") throw new NoEncontrado();
  return { tipo: params.tipo, id: idDeEmpresa(params) } as const;
}

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const { tipo, id } = queRevisar(params);
    const revision = await servicioDeModeracion(sesion, env).revision(tipo, id);
    return data({ revision }, { headers: encabezados });
  } catch (error) {
    return errorDeCarga(error);
  }
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoAdmin(request, env);
    encabezados = acceso.encabezados;
    const { tipo, id } = queRevisar(params);
    const decision = validar(esquemaModeracion, datosDeFormulario(await request.formData()));
    await servicioDeModeracion(acceso.sesion, env).resolver(tipo, id, decision);
    return redirect(`/admin?hecho=${decision.resultado}`, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const REGRESAR = { a: "/admin", texto: "Por revisar" };

export default function RevisionDeContenido({ loaderData, actionData }: Route.ComponentProps) {
  const { revision } = loaderData;
  const navegacion = useNavigation();
  const campos = actionData?.campos;

  if (!revision) {
    return (
      <MarcoAdmin titulo="Ya no espera revisión" regresar={REGRESAR}>
        <Tarjeta>
          <p className="text-ink-soft">
            Alguien ya la resolvió, o la empresa la cerró. No tienes que hacer nada.
          </p>
        </Tarjeta>
      </MarcoAdmin>
    );
  }

  const esVacante = revision.tipo === "vacante";
  return (
    <MarcoAdmin
      titulo={revision.tipo === "vacante" ? revision.titulo : revision.nombre}
      detalle={NOMBRE_REVISION[revision.tipo]}
      regresar={REGRESAR}
    >
      <div className="-mt-6 text-ink-soft">
        <Link
          to={`/admin/empresas/${revision.empresaId}`}
          className="inline-flex min-h-11 items-center text-sky-600 underline underline-offset-4"
        >
          {revision.empresa}
        </Link>
        {revision.sucursal && <p>{`Sucursal ${revision.sucursal}`}</p>}
      </div>

      <ContenidoRevision revision={revision} />

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Tu decisión</h2>
        <Form key={revision.version} method="post" noValidate className="flex flex-col gap-5">
          {actionData?.error && !campos?.resultado && !campos?.nota && (
            <Aviso tono="error">{actionData.error}</Aviso>
          )}
          <input type="hidden" name="version" value={revision.version} />
          <Opciones
            leyenda="Elige una"
            nombre="resultado"
            opciones={[
              {
                valor: "aprobada",
                texto: "Aprobar",
                detalle: esVacante ? "Se publica al momento, por 30 días" : "Se aplica al momento",
              },
              {
                valor: "rechazada",
                texto: esVacante ? "Regresarla para que la corrija" : "Rechazar",
                detalle: esVacante
                  ? "Queda como borrador, con todo lo que escribió"
                  : "Sigue la versión anterior",
              },
            ]}
            marcadas={[]}
            error={campos?.resultado}
          />
          <AreaTexto
            etiqueta="Motivo"
            ayuda="Obligatorio si no la apruebas. La empresa lo va a leer."
            name="nota"
            rows={3}
            maximo={500}
            error={campos?.nota}
          />
          <Boton type="submit" cargando={navegacion.formMethod === "POST"}>
            Guardar decisión
          </Boton>
        </Form>
      </section>
    </MarcoAdmin>
  );
}
