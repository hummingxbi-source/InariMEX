import { esquemaFiltrosVacantes, esquemaIdVacante } from "@inarimex/esquemas";
import { IconoListo } from "@inarimex/ui";
import { data, Link } from "react-router";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { NOMBRE_SECTOR } from "../../features/cv/textos";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { LogoEmpresa, urlDeLogo } from "../../features/vacantes/Marca";
import { TarjetaParaTi } from "../../features/vacantes/ParaTi";
import type { Route } from "./+types/vacante-empresa";
import {
  buscarVacantesDelCandidato,
  empresasDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  guardadasDelCandidato,
} from "./acceso.server";

// EMPRESA-CIERRE 4.6 · El perfil de la empresa que ve el candidato (D-137). Se llega desde una de sus
// vacantes, así que nunca se da el id de la empresa.
// PENDIENTE: la frase de respuesta ("responde a la mayoría"), que espera una función de B.

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `${loaderData?.empresa?.nombre ?? "Empresa"} · InariMex` }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const id = esquemaIdVacante.safeParse(params.id);
  const perfil = id.success ? await empresasDelCandidato(env, acceso).perfil(id.data) : null;
  if (!perfil) {
    return data({ id: params.id, empresa: null }, { status: 404, headers: acceso.encabezados });
  }
  // El porcentaje es el mismo que en las listas.
  const todos = esquemaFiltrosVacantes.parse({ sector: "todos" });
  const [{ vacantes }, guardadas] = await Promise.all([
    buscarVacantesDelCandidato(request, env, acceso, todos),
    guardadasDelCandidato(env, acceso).ids(),
  ]);
  const coincidencias = new Map(vacantes.map((v) => [v.id, v.coincidencia]));
  return data(
    {
      id: params.id,
      empresa: {
        nombre: perfil.nombre,
        sector: NOMBRE_SECTOR[perfil.sector],
        descripcion: perfil.descripcion,
        verificada: perfil.verificada,
        domiciliosVerificados: perfil.domiciliosVerificados,
        logoUrl: urlDeLogo(params.id, perfil.tieneLogo),
        sucursales: perfil.sucursales.map((s) => ({
          nombre: s.nombre,
          lugar: [s.domicilio, s.municipio].filter(Boolean).join(", "),
          vacantes: s.vacantes.map((v) => ({
            ...v,
            // La sucursal ya va en el título: así el color y las iniciales son los de las listas.
            empresaNombre: perfil.nombre,
            logoUrl: urlDeLogo(v.id, perfil.tieneLogo),
            porcentaje: coincidencias.get(v.id)?.porcentaje ?? null,
            otroSector: coincidencias.get(v.id) === null,
            guardada: guardadas.includes(v.id),
          })),
        })),
      },
    },
    { headers: acceso.encabezados },
  );
}

export default function EmpresaDeVacante({ loaderData }: Route.ComponentProps) {
  const { id, empresa: e } = loaderData;
  if (!e) {
    return (
      <MarcoCandidato pestana="vacantes">
        <ZorroDice>
          No puedo enseñarte esta empresa: la vacante que abriste ya no está disponible.
        </ZorroDice>
        <Link
          to="/candidato/vacantes"
          className="self-start font-semibold text-sky-600 hover:underline"
        >
          Ver vacantes para ti
        </Link>
      </MarcoCandidato>
    );
  }
  return (
    <MarcoCandidato pestana="vacantes" amplio>
      <Link to={`/candidato/vacantes/${id}`} className="self-start text-sky-600 hover:underline">
        ← La vacante
      </Link>

      <header className="flex items-center gap-4">
        <LogoEmpresa empresa={e.nombre} logoUrl={e.logoUrl} tamano="grande" />
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-semibold break-words text-navy">{e.nombre}</h1>
          <p className="text-ink-soft">{e.sector}</p>
        </div>
      </header>

      {e.verificada && (
        <section className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 font-semibold text-navy">
            <IconoListo tamano={20} className="shrink-0 text-sky-600" />
            Empresa verificada
          </h2>
          <p className="text-ink-soft">
            {e.domiciliosVerificados
              ? "Revisamos sus datos fiscales y los domicilios que ves aquí."
              : "Revisamos sus datos fiscales."}
          </p>
        </section>
      )}

      {e.descripcion && (
        <section className="flex max-w-prose flex-col gap-1">
          <h2 className="font-semibold text-navy">Sobre la empresa</h2>
          <p className="whitespace-pre-line break-words text-ink-soft">{e.descripcion}</p>
        </section>
      )}

      {e.sucursales.map((s) => (
        <section key={s.vacantes[0]?.id} className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-semibold text-navy">{s.nombre ?? "Vacantes abiertas"}</h2>
            {s.lugar && <p className="text-ink-soft">{s.lugar}</p>}
          </div>
          <ul className="grid gap-3 lg:grid-cols-2">
            {s.vacantes.map((v) => (
              <li key={v.id}>
                <TarjetaParaTi v={v} guardada={v.guardada} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </MarcoCandidato>
  );
}
