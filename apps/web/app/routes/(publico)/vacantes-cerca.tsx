import { type BusquedaPrevia, esquemaBusquedaPrevia, type Sector } from "@inarimex/esquemas";
import { clasesBoton, IconoRegresar, Logo, unir } from "@inarimex/ui";
import { useEffect, useRef, useState } from "react";
import { Form, Link, redirect, useNavigation } from "react-router";
import {
  destinoTrasEntrar,
  servicioDeVistaPrevia,
  type VistaPrevia,
} from "../../../server/dominios/plataforma";
import { ipDe, obtenerSesion } from "../../../server/nucleo";
import { NOMBRE_TURNO } from "../../features/cv/textos";
import { ChipsPuesto } from "../../features/primeros-pasos/ChipsPuesto";
import { PuntosMiniPaso } from "../../features/primeros-pasos/PuntosMiniPaso";
import { TEXTO_SECTOR } from "../../features/primeros-pasos/puestos";
import { TarjetasSector } from "../../features/primeros-pasos/TarjetasSector";
import { Zorro } from "../../features/recorrido/Zorro";
import { LogoEmpresa, sueldoCorto } from "../../features/vacantes/Marca";
import type { Route } from "./+types/vacantes-cerca";

// "Vacantes cerca de ti" SIN cuenta (estilo Duolingo: primero ves lo que hay, luego te registras).
// Tres preguntas de una en una (sector, puesto, municipio) y el conteo real de vacantes.
// Lo que eligió viaja a /registro y de ahí a su CV, para no volver a preguntarlo.

export function meta(_: Route.MetaArgs) {
  return [
    { title: "Vacantes cerca de ti · InariMex" },
    {
      name: "description",
      content:
        "Mira cuántas vacantes de salud, restaurantes y escuelas hay cerca de ti, sin crear cuenta.",
    },
  ];
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion } = await obtenerSesion(request, env);
  if (sesion) throw redirect(destinoTrasEntrar(sesion.rol));

  const url = new URL(request.url);
  const leida = esquemaBusquedaPrevia.safeParse(Object.fromEntries(url.searchParams));
  const busqueda = leida.success ? leida.data : null;
  // "Cambiar búsqueda" vuelve a las preguntas con lo que ya había elegido.
  const editar = url.searchParams.has("editar");
  try {
    const consulta = await servicioDeVistaPrevia(env).consultar(
      editar ? null : busqueda,
      ipDe(request),
    );
    const { municipios, resultado, porSector } = consulta;
    return { busqueda, editar, municipios, porSector, resultado, fallo: false };
  } catch (error) {
    console.warn("vista_previa_no_disponible", { error: String(error).slice(0, 120) });
    return {
      busqueda,
      editar,
      municipios: [] as string[],
      porSector: null,
      resultado: null,
      fallo: !editar,
    };
  }
}

const PREGUNTAS = [
  "Te ayudo a ver qué hay para ti. ¿En qué sector te gustaría trabajar?",
  "¿Qué puesto buscas? Toca uno o escríbelo.",
  "¿Dónde vives? Así te enseño primero lo que te queda cerca.",
] as const;

export default function VacantesCerca({ loaderData }: Route.ComponentProps) {
  const { busqueda, resultado, municipios, porSector, fallo, editar } = loaderData;
  return (
    <main className="fondo-oscuro flex min-h-dvh flex-col bg-navy-900 px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-paper sm:px-16">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 lg:max-w-6xl lg:px-6">
        {busqueda && !editar && (resultado || fallo) ? (
          <Resultado busqueda={busqueda} resultado={resultado} />
        ) : (
          <Preguntas municipios={municipios} inicial={busqueda} porSector={porSector} />
        )}
      </div>
    </main>
  );
}

function Preguntas({
  municipios,
  inicial,
  porSector,
}: {
  municipios: string[];
  inicial: BusquedaPrevia | null;
  porSector: Record<string, number> | null;
}) {
  const [paso, setPaso] = useState(0);
  const [sector, setSector] = useState<Sector | "">(inicial?.sector ?? "");
  const [puesto, setPuesto] = useState(inicial?.puesto ?? "");
  const [municipio, setMunicipio] = useState(inicial?.municipio ?? "");
  const enviando = useNavigation().state !== "idle";
  const campo = useRef<HTMLInputElement>(null);

  // Al cambiar de pregunta, el foco va al campo para escribir sin otro toque.
  useEffect(() => {
    if (paso > 0) campo.current?.focus({ preventScroll: true });
  }, [paso]);

  // El zorro reacciona a lo que eliges (guía, no festejo): así se nota que te escucha.
  const reaccion = (() => {
    if (paso === 0 && sector) {
      const nombre = TEXTO_SECTOR[sector].titulo.toLowerCase();
      const n = porSector?.[sector];
      if (n === undefined)
        return `¡${TEXTO_SECTOR[sector].titulo}, anotado! Sigamos con el puesto.`;
      if (n === 0)
        return `Todavía no hay vacantes de ${nombre} publicadas, pero te aviso en cuanto salgan.`;
      return `¡Buena elección! Ahorita hay ${n} ${n === 1 ? "vacante" : "vacantes"} de ${nombre}. Sigamos.`;
    }
    if (paso === 1 && puesto.trim()) return `${puesto.trim()}, anotado. Ahora dime dónde vives.`;
    if (paso === 2 && municipio.trim().length > 2)
      return `Perfecto, te enseño primero lo que hay cerca de ${municipio.trim()}.`;
    return null;
  })();

  return (
    <>
      <nav className="flex items-center justify-between">
        {paso === 0 ? (
          <Link to="/" className="flex min-h-11 items-center gap-1.5 text-sky-200 hover:text-paper">
            <IconoRegresar tamano={18} />
            Inicio
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setPaso((p) => p - 1)}
            className="flex min-h-11 items-center gap-1.5 text-sky-200 hover:text-paper"
          >
            <IconoRegresar tamano={18} />
            Atrás
          </button>
        )}
        <PuntosMiniPaso actual={paso} total={3} oscuro />
      </nav>
      {/* La pregunta la dice el zorro y cambia; quien usa lector de pantalla necesita un título fijo. */}
      <h1 className="sr-only">Busca vacantes cerca de ti</h1>

      {/* Celular: el zorro arriba y la pregunta abajo. Computadora: el zorro grande a la
          izquierda y la pregunta a la derecha, centrados en la pantalla. */}
      <div className="flex flex-1 flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-center lg:gap-20 lg:pb-16">
        <div className="flex items-end gap-3 lg:flex-col-reverse lg:items-start lg:gap-6">
          <Zorro className="w-20 shrink-0 lg:w-48" moverCola={Boolean(reaccion) || paso === 0} />
          <p
            key={`burbuja-${paso}-${reaccion ? "r" : "p"}-${sector}`}
            aria-live="polite"
            className={unir(
              "zorro-asoma rounded-tarjeta border px-4 py-3 text-lg leading-snug lg:px-6 lg:py-5 lg:text-3xl lg:leading-tight lg:font-semibold",
              reaccion ? "border-orange bg-navy-deep" : "border-navy-700 bg-navy-deep",
            )}
          >
            {reaccion ?? PREGUNTAS[paso]}
          </p>
        </div>

        <Form
          method="get"
          className="flex flex-1 flex-col gap-5 lg:flex-none"
          onSubmit={(evento) => {
            // Enter en una pregunta que no es la última avanza, no busca todavía.
            if (paso < 2) {
              evento.preventDefault();
              if (paso === 1) setPaso(2);
            }
          }}
        >
          {/* Lo ya respondido viaja oculto; cada pregunta enseña solo su campo. */}
          <input type="hidden" name="sector" value={sector} />
          {paso !== 1 && <input type="hidden" name="puesto" value={puesto} />}
          {paso !== 2 && <input type="hidden" name="municipio" value={municipio} />}

          {paso === 0 && (
            <div className="entra-pregunta">
              <TarjetasSector
                name="sector-eleccion"
                valor={sector}
                alCambiar={setSector}
                conteos={porSector ?? undefined}
                oscuro
              />
            </div>
          )}

          {paso === 1 && (
            <div key="puesto" className="entra-pregunta flex flex-col gap-4">
              <label htmlFor="puesto" className="sr-only">
                Puesto que buscas
              </label>
              <input
                ref={campo}
                id="puesto"
                name="puesto"
                value={puesto}
                onChange={(e) => setPuesto(e.currentTarget.value)}
                maxLength={120}
                autoComplete="organization-title"
                placeholder="Escribe el puesto"
                className="min-h-14 rounded-campo border border-navy-700 bg-navy-deep px-4 text-lg text-paper placeholder:text-sky-300 placeholder:italic focus:border-orange focus:outline-none"
              />
              <ChipsPuesto sector={sector || null} valor={puesto} alElegir={setPuesto} oscuro />
            </div>
          )}

          {paso === 2 && (
            <div key="municipio" className="entra-pregunta flex flex-col gap-2">
              <label htmlFor="municipio" className="sr-only">
                Municipio o alcaldía donde vives
              </label>
              <input
                ref={campo}
                id="municipio"
                name="municipio"
                value={municipio}
                onChange={(e) => setMunicipio(e.currentTarget.value)}
                maxLength={120}
                list="municipios-con-vacantes"
                autoComplete="address-level2"
                placeholder="Ej. Metepec o Coyoacán"
                className="min-h-14 rounded-campo border border-navy-700 bg-navy-deep px-4 text-lg text-paper placeholder:text-sky-300 placeholder:italic focus:border-orange focus:outline-none"
              />
              <datalist id="municipios-con-vacantes">
                {municipios.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
              <p className="text-sm text-sky-200">CDMX y Estado de México, por ahora.</p>
            </div>
          )}

          <div className="mt-auto flex flex-col gap-2 pt-4 lg:mt-2">
            {paso === 1 && (
              <button
                type="button"
                onClick={() => setPaso(2)}
                className={clasesBoton("principal", true)}
              >
                {puesto.trim() ? "Seguir" : "Lo veo después"}
              </button>
            )}
            {paso === 2 && (
              <button
                type="submit"
                disabled={enviando}
                className={unir(clasesBoton("principal", true), "boton-toque")}
              >
                {enviando ? "Buscando…" : "Ver mis vacantes"}
              </button>
            )}
            {paso === 0 && (
              <>
                <button
                  type="button"
                  disabled={!sector}
                  onClick={() => setPaso(1)}
                  className={
                    sector
                      ? unir(clasesBoton("principal", true), "boton-toque")
                      : "inline-flex min-h-12 w-full items-center justify-center rounded-campo border border-navy-700 font-semibold text-sky-300"
                  }
                >
                  {sector ? "Seguir" : "Elige un sector"}
                </button>
                <p className="text-center text-sm text-sky-200">
                  Sin cuenta y sin dar tu correo. Toma 20 segundos.
                </p>
              </>
            )}
          </div>
        </Form>
      </div>
    </>
  );
}

/** Sube de 0 al número real en medio segundo (sin animación si piden reducir movimiento). */
function useConteo(objetivo: number) {
  const [valor, setValor] = useState(objetivo);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || objetivo === 0) {
      setValor(objetivo);
      return;
    }
    const inicio = performance.now();
    let cuadro = 0;
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / 600);
      setValor(Math.round(objetivo * (1 - (1 - t) ** 3)));
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    setValor(0);
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [objetivo]);
  return valor;
}

function Resultado({
  busqueda,
  resultado,
}: {
  busqueda: BusquedaPrevia;
  resultado: VistaPrevia | null;
}) {
  const total = useConteo(resultado?.total ?? 0);
  const sectorTexto = TEXTO_SECTOR[busqueda.sector].titulo.toLowerCase();
  const registro = `/registro?${new URLSearchParams({
    rol: "candidato",
    sector: busqueda.sector,
    puesto: busqueda.puesto,
    municipio: busqueda.municipio,
  })}`;
  const cambiar = `/vacantes-cerca?${new URLSearchParams({
    sector: busqueda.sector,
    puesto: busqueda.puesto,
    municipio: busqueda.municipio,
    editar: "1",
  })}`;

  return (
    <>
      <nav className="flex items-center justify-between">
        <Logo fondo="oscuro" className="text-2xl" />
        <Link to={cambiar} className="min-h-11 content-center text-sky-200 hover:text-paper">
          Cambiar búsqueda
        </Link>
      </nav>

      <div className="flex flex-1 flex-col gap-6 lg:grid lg:grid-cols-2 lg:grid-rows-[auto_auto] lg:content-center lg:gap-x-20 lg:gap-y-8 lg:pb-16">
        {!resultado ? (
          <section className="entra-pregunta flex flex-col gap-3">
            <h1 className="text-3xl font-semibold">Ya casi</h1>
            <p className="text-lg text-sky-200">
              No pude cargar las vacantes en este momento. Crea tu cuenta y te las enseño en tu
              inicio.
            </p>
          </section>
        ) : resultado.total === 0 ? (
          <section className="entra-pregunta flex flex-col gap-3">
            <h1 className="text-3xl leading-tight font-semibold">
              Aún no hay vacantes de {sectorTexto} publicadas
            </h1>
            <p className="text-lg text-sky-200">
              Están llegando empresas cada semana. Crea tu cuenta y arma tu CV: te aviso por correo
              en cuanto salga una que te quede.
            </p>
          </section>
        ) : (
          <section className="flex flex-col gap-5 lg:contents" aria-live="polite">
            <div className="entra-pregunta flex flex-col gap-1 lg:col-start-1 lg:row-start-1 lg:self-end">
              <p className="text-lg text-sky-200">Encontré</p>
              <h1 className="text-3xl leading-tight font-semibold lg:text-5xl">
                <span className="numero-grande text-6xl text-orange lg:text-8xl">{total}</span>{" "}
                {resultado.total === 1 ? "vacante" : "vacantes"} de {sectorTexto}
              </h1>
              <p className="text-lg text-sky-200">
                {resultado.enTuMunicipio > 0
                  ? `${resultado.enTuMunicipio} en ${busqueda.municipio}, las demás en CDMX y Edomex.`
                  : "En CDMX y Estado de México."}
              </p>
              {resultado.total > resultado.muestra.length && (
                <Link
                  to={`/empleos/${busqueda.sector}`}
                  className="inline-flex min-h-11 items-center self-start text-sky-200 underline underline-offset-4 hover:text-paper"
                >
                  Ver más empleos de {sectorTexto}
                </Link>
              )}
            </div>

            <ul className="lista-escalonada flex flex-col gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
              {resultado.muestra.map((v) => (
                <li
                  key={`${v.titulo}-${v.empresaNombre}-${v.municipio}`}
                  className="entra-pregunta flex items-center gap-3 rounded-tarjeta border border-navy-700 bg-navy-deep p-4"
                >
                  <LogoEmpresa empresa={v.empresaNombre} borde />
                  <div className="flex min-w-0 flex-col">
                    <p className="line-clamp-2 font-semibold">{v.titulo}</p>
                    <p className="text-sm break-words text-sky-200">
                      {v.empresaNombre} · {v.municipio}
                    </p>
                    <p className="text-sm text-orange-300">
                      {sueldoCorto(v.sueldoMin, v.sueldoMax)}
                      {v.turno && v.turno in NOMBRE_TURNO
                        ? ` · ${NOMBRE_TURNO[v.turno as keyof typeof NOMBRE_TURNO]}`
                        : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="festejo-detalle mt-auto flex flex-col gap-3 pt-2 lg:col-start-1 lg:row-start-2 lg:mt-0 lg:self-start">
          <div className="flex items-end gap-3">
            <Zorro className="w-12 shrink-0" />
            <p className="rounded-tarjeta border border-navy-700 bg-navy-deep px-4 py-3 text-base">
              Te guardo esta búsqueda. Crea tu cuenta y armamos tu CV juntos en unos 5 minutos.
            </p>
          </div>
          <Link to={registro} className={unir(clasesBoton("principal", true), "boton-toque")}>
            Crear mi cuenta para postularme
          </Link>
          <Link
            to="/entrar"
            className="inline-flex min-h-11 items-center justify-center text-sky-200 hover:text-paper"
          >
            Ya tengo cuenta
          </Link>
        </div>
      </div>
    </>
  );
}
