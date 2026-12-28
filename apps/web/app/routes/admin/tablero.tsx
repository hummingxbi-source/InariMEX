import { esquemaMetas, SECTORES } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { repositorioDeTablero } from "../../../server/dominios/plataforma";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import {
  conComas,
  diaCorto,
  Embudo,
  Medidor,
  PorCategoria,
  PorDia,
} from "../../features/admin/Graficas";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import { NOMBRE_SECTOR } from "../../features/cv/textos";
import type { Route } from "./+types/tablero";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// Cómo va el piloto contra sus metas (RF-80). Los ingresos y el paso de prueba a pago se
// agregan cuando existan. El pre-registro está en /admin/pre-registros.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Tablero · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const repo = repositorioDeTablero(sesion, env);
    const parametros = new URL(request.url).searchParams;
    const desdeElInicio = parametros.get("periodo") === "todo";
    const [tablero, embudos] = await Promise.all([
      repo.ver(),
      repo.embudos(desdeElInicio ? null : 30),
    ]);
    const guardadas = parametros.get("hecho") === "metas";
    return data({ ...tablero, embudos, desdeElInicio, guardadas }, { headers: encabezados });
  } catch (error) {
    return errorDeCarga(error);
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoAdmin(request, env);
    encabezados = acceso.encabezados;
    const metas = validar(esquemaMetas, datosDeFormulario(await request.formData()));
    await repositorioDeTablero(acceso.sesion, env).ponerMetas(metas);
    return redirect("/admin/tablero?hecho=metas", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const SERIES = [
  { clave: "candidatos", titulo: "Candidatos nuevos" },
  { clave: "empresas", titulo: "Empresas nuevas" },
  { clave: "postulaciones", titulo: "Postulaciones" },
] as const;

// En el orden de embudos_admin() en la base.
const PASOS = {
  candidatos: [
    "Crearon su cuenta",
    "Confirmaron su correo",
    "Terminaron su CV",
    "Se postularon",
    "Llegaron a entrevista",
    "Los contrataron",
  ],
  empresas: [
    "Registraron su empresa",
    "Quedaron verificadas",
    "Publicaron una vacante",
    "Recibieron postulaciones",
    "Llamaron a entrevista",
    "Contrataron",
  ],
};
const enPasos = (nombres: string[], cuantos: number[]) =>
  nombres.map((nombre, i) => ({ nombre, cuantos: cuantos[i] ?? 0 }));

export default function Tablero({ loaderData, actionData }: Route.ComponentProps) {
  const { empresasActivas, candidatos, metas, postulaciones, vacantesPorSector, dias, guardadas } =
    loaderData;
  const { embudos, desdeElInicio } = loaderData;
  const guardando = useNavigation().formMethod === "POST";
  const hoy = dias.at(-1)?.dia ?? "";
  const vacantes = SECTORES.reduce((suma, sector) => suma + vacantesPorSector[sector], 0);
  const campos = actionData?.campos;

  return (
    <MarcoAdmin
      titulo="Tablero"
      detalle="Cómo vamos contra las metas."
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      {guardadas && !actionData && <Aviso tono="exito">Guardé las metas.</Aviso>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Medidor
          titulo="Empresas activas"
          valor={empresasActivas}
          meta={metas.empresas}
          detalle="Verificadas y con al menos una vacante que los candidatos ven hoy."
        />
        <Medidor
          titulo="Candidatos"
          valor={candidatos}
          meta={metas.candidatos}
          detalle="Cuentas con su correo confirmado, sin contar las suspendidas."
        />
      </div>

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-semibold">Vacantes activas</h2>
          <p className="text-ink-soft">
            {vacantes === 1
              ? "1 a la vista de los candidatos"
              : `${conComas(vacantes)} a la vista de los candidatos`}
          </p>
        </div>
        <PorCategoria
          filas={SECTORES.map((sector) => ({
            nombre: NOMBRE_SECTOR[sector],
            cuantos: vacantesPorSector[sector],
          }))}
        />
      </section>

      <section className="flex flex-col gap-6">
        <div>
          <h2 className="text-xl font-semibold">Últimos 30 días</h2>
          <p className="text-ink-soft">
            {`Desde que empezamos: ${conComas(postulaciones)} ${postulaciones === 1 ? "postulación" : "postulaciones"}.`}
          </p>
        </div>
        {SERIES.map(({ clave, titulo }) => (
          <PorDia
            key={clave}
            titulo={titulo}
            hoy={hoy}
            dias={dias.map((d) => ({ dia: d.dia, cuantos: d[clave] }))}
          />
        ))}
        <details>
          <summary className="min-h-11 cursor-pointer content-center text-sky-600 underline underline-offset-4">
            Ver los números por día
          </summary>
          <table className="mt-2 w-full text-left tabular-nums">
            <thead className="text-sm text-ink-muted">
              <tr>
                <th className="py-2 font-medium">Día</th>
                <th className="py-2 text-right font-medium">Candidatos</th>
                <th className="py-2 text-right font-medium">Empresas</th>
                <th className="py-2 text-right font-medium">Postul.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist text-navy">
              {[...dias].reverse().map((d) => (
                <tr key={d.dia}>
                  <th className="py-2 font-normal">{d.dia === hoy ? "Hoy" : diaCorto(d.dia)}</th>
                  <td className="py-2 text-right">{conComas(d.candidatos)}</td>
                  <td className="py-2 text-right">{conComas(d.empresas)}</td>
                  <td className="py-2 text-right">{conComas(d.postulaciones)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className="flex flex-col gap-6" aria-labelledby="hasta-donde">
        <div className="flex flex-col items-start">
          <h2 id="hasta-donde" className="text-xl font-semibold">
            Hasta dónde llegan
          </h2>
          <p className="text-ink-soft">
            {desdeElInicio
              ? "Todas las cuentas, desde que empezamos."
              : "Quienes se registraron en los últimos 30 días."}
          </p>
          <Link
            to={desdeElInicio ? "/admin/tablero" : "/admin/tablero?periodo=todo"}
            preventScrollReset
            className="inline-flex min-h-11 items-center text-sky-600 underline underline-offset-4"
          >
            {desdeElInicio ? "Ver los últimos 30 días" : "Ver desde el inicio"}
          </Link>
        </div>
        <div className="grid gap-8 sm:grid-cols-2">
          <Embudo titulo="Candidatos" pasos={enPasos(PASOS.candidatos, embudos.candidatos)} />
          <Embudo titulo="Empresas" pasos={enPasos(PASOS.empresas, embudos.empresas)} />
        </div>
      </section>

      <details
        open={!!actionData}
        className="rounded-tarjeta border border-mist bg-paper-2 p-4 sm:px-6"
      >
        <summary className="min-h-11 cursor-pointer content-center font-semibold text-navy">
          Cambiar las metas
        </summary>
        <Form
          key={`${metas.empresas}-${metas.candidatos}`}
          method="post"
          noValidate
          className="mt-3 flex flex-col items-start gap-5 [&>*]:w-full"
        >
          {actionData?.error && !campos?.empresas && !campos?.candidatos && (
            <Aviso tono="error">{actionData.error}</Aviso>
          )}
          <Campo
            etiqueta="Empresas activas"
            name="empresas"
            inputMode="numeric"
            autoComplete="off"
            defaultValue={metas.empresas}
            error={campos?.empresas}
          />
          <Campo
            etiqueta="Candidatos"
            name="candidatos"
            inputMode="numeric"
            autoComplete="off"
            defaultValue={metas.candidatos}
            error={campos?.candidatos}
          />
          <Boton type="submit" cargando={guardando}>
            Guardar metas
          </Boton>
        </Form>
      </details>
    </MarcoAdmin>
  );
}
