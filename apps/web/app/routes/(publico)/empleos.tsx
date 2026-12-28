import { SECTORES, type Sector } from "@inarimex/esquemas";
import { clasesBoton, Logo } from "@inarimex/ui";
import { data, Link, redirect } from "react-router";
import {
  type MunicipioConEmpleos,
  type PaginaDeEmpleos,
  servicioDeEmpleos,
} from "../../../server/dominios/plataforma";
import { ipDe } from "../../../server/nucleo";
import { NOMBRE_TURNO } from "../../features/cv/textos";
import { TEXTO_SECTOR } from "../../features/primeros-pasos/puestos";
import { LogoEmpresa, sueldoCorto } from "../../features/vacantes/Marca";
import type { Route } from "./+types/empleos";
import { origenPublico, siVaMuyRapido } from "./empleos.server";

// RF-94 · Empleos por sector y municipio, sin cuenta: /empleos, /empleos/salud, /empleos/salud/metepec.
// Son para quien llega desde un buscador.

const ZONA = "CDMX y Estado de México";
const cuantas = (n: number) => `${n} ${n === 1 ? "vacante" : "vacantes"}`;
const esSector = (texto: string): texto is Sector => SECTORES.some((s) => s === texto);

/** "salud en Metepec". */
const tema = (sector: Sector, municipio: MunicipioConEmpleos | null) =>
  `${TEXTO_SECTOR[sector].titulo.toLowerCase()} en ${municipio?.nombre ?? ZONA}`;

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sector, municipio } = params;
  if (sector !== undefined && !esSector(sector)) throw data(null, { status: 404 });
  const pagina: PaginaDeEmpleos | null = await servicioDeEmpleos(env)
    .pagina({ sector, municipio }, ipDe(request))
    .catch(siVaMuyRapido);
  if (!pagina) throw data(null, { status: 404 });
  // Una sola dirección por página: "/empleos/salud/Metepec" lleva a la de minúsculas.
  if (pagina.municipio && pagina.municipio.slug !== municipio) {
    throw redirect(`/empleos/${sector}/${pagina.municipio.slug}`, 301);
  }
  const ruta = ["/empleos", sector, pagina.municipio?.slug].filter(Boolean).join("/");
  return { ...pagina, sector: sector ?? null, url: origenPublico(request, env) + ruta };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: "Empleos · InariMex" }];
  const { sector, municipio, sectores, url } = loaderData;
  const total = totalDe(loaderData);
  const titulo = sector ? `Empleos de ${tema(sector, municipio)}` : `Empleos en ${ZONA}`;
  const descripcion = `${cuantas(total)} ${sector ? `de ${tema(sector, municipio)}` : `en ${ZONA}`}. Mira el puesto, la empresa y el sueldo sin crear cuenta.`;
  return [
    { title: `${titulo} · InariMex` },
    { name: "description", content: descripcion },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:title", content: titulo },
    { property: "og:description", content: descripcion },
    { property: "og:url", content: url },
    // Una página sin vacantes no le sirve a quien busca.
    ...(sector && !sectores.some((s) => s.sector === sector && s.total > 0)
      ? [{ name: "robots", content: "noindex" }]
      : []),
  ];
}

function totalDe({
  sector,
  municipio,
  sectores,
}: Pick<PaginaDeEmpleos, "sectores" | "municipio"> & { sector: Sector | null }): number {
  if (municipio) return municipio.total;
  return sectores
    .filter((s) => sector === null || s.sector === sector)
    .reduce((suma, s) => suma + s.total, 0);
}

const ENLACE = "inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline";

export default function Empleos({ loaderData }: Route.ComponentProps) {
  const { sector, municipio, sectores, vacantes } = loaderData;
  const total = totalDe(loaderData);
  const registro = `/registro?${new URLSearchParams({
    rol: "candidato",
    ...(sector ? { sector } : {}),
    ...(municipio ? { municipio: municipio.nombre } : {}),
  })}`;
  const otros = sectores.find((s) => s.sector === sector)?.municipios ?? [];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-mist bg-paper-2">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-2 lg:max-w-5xl">
          <Link to="/" aria-label="InariMex, inicio" className="flex min-h-11 items-center">
            <Logo />
          </Link>
          <Link to="/entrar" className={ENLACE}>
            Entrar
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-8 lg:max-w-5xl">
        <div className="flex flex-col gap-2">
          {sector && (
            <Link to={municipio ? `/empleos/${sector}` : "/empleos"} className={ENLACE}>
              {municipio
                ? `Todos los empleos de ${TEXTO_SECTOR[sector].titulo.toLowerCase()}`
                : "Todos los sectores"}
            </Link>
          )}
          <h1 className="text-3xl leading-tight font-semibold text-navy sm:text-4xl">
            {sector ? `Empleos de ${tema(sector, municipio)}` : `Empleos en ${ZONA}`}
          </h1>
          <p className="text-lg text-ink-soft">
            {total > 0
              ? `Hoy hay ${cuantas(total)}. Míralas sin crear cuenta.`
              : "Todavía no hay vacantes publicadas. Crea tu cuenta y te aviso cuando salga una para ti."}
          </p>
        </div>

        {sector ? (
          <>
            {vacantes.length > 0 && (
              <section aria-label="Vacantes" className="flex flex-col gap-3">
                <ul className="grid gap-3 lg:grid-cols-2">
                  {vacantes.map((v, i) => (
                    <li
                      // biome-ignore lint/suspicious/noArrayIndexKey: no traen id y no cambian de orden
                      key={i}
                      className="flex items-center gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4"
                    >
                      <LogoEmpresa empresa={v.empresaNombre} />
                      <div className="flex min-w-0 flex-col">
                        <h2 className="font-semibold text-navy">{v.titulo}</h2>
                        <p className="break-words text-ink-soft">
                          {[v.empresaNombre, v.municipio].filter(Boolean).join(" · ")}
                        </p>
                        <p className="text-ink">
                          {sueldoCorto(v.sueldoMin, v.sueldoMax)}
                          {v.turno && v.turno in NOMBRE_TURNO
                            ? ` · ${NOMBRE_TURNO[v.turno as keyof typeof NOMBRE_TURNO]}`
                            : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                {total > vacantes.length && (
                  <p className="text-ink-soft">
                    Aquí ves las {vacantes.length} más nuevas. Con tu cuenta puedes ver todas.
                  </p>
                )}
              </section>
            )}
            <Link to={registro} className={`${clasesBoton("principal")} self-start max-sm:w-full`}>
              {total > 0 ? "Crear mi cuenta para postularme" : "Crear mi cuenta"}
            </Link>
            <Municipios
              titulo={`${TEXTO_SECTOR[sector].titulo} por municipio`}
              sector={sector}
              municipios={otros.filter((m) => m.slug !== municipio?.slug)}
            />
          </>
        ) : (
          <>
            {sectores
              .filter((s) => s.total > 0)
              .map((s) => (
                <section key={s.sector} className="flex flex-col gap-1 border-t border-mist pt-6">
                  <h2 className="text-xl font-semibold text-navy">
                    {TEXTO_SECTOR[s.sector].titulo}
                  </h2>
                  <p className="text-ink-soft">{TEXTO_SECTOR[s.sector].texto}</p>
                  <Link to={`/empleos/${s.sector}`} className={`${ENLACE} font-semibold`}>
                    Ver {cuantas(s.total)} de {TEXTO_SECTOR[s.sector].titulo.toLowerCase()}
                  </Link>
                  <Municipios sector={s.sector} municipios={s.municipios} />
                </section>
              ))}
            <Link to={registro} className={`${clasesBoton("principal")} self-start max-sm:w-full`}>
              Crear mi cuenta
            </Link>
          </>
        )}
      </main>
    </div>
  );
}

/** Enlaces a cada municipio con vacantes: la persona brinca de uno a otro, y el buscador también. */
function Municipios({
  titulo,
  sector,
  municipios,
}: {
  titulo?: string;
  sector: Sector;
  municipios: MunicipioConEmpleos[];
}) {
  if (municipios.length === 0) return null;
  return (
    <nav aria-label={titulo ?? `${TEXTO_SECTOR[sector].titulo} por municipio`}>
      {titulo && <h2 className="text-xl font-semibold text-navy">{titulo}</h2>}
      <ul className="flex flex-wrap gap-x-6">
        {municipios.map((m) => (
          <li key={m.slug}>
            <Link to={`/empleos/${sector}/${m.slug}`} className={ENLACE}>
              {m.nombre} ({m.total})
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
