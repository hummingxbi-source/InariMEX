import {
  CONTRATOS,
  esquemaFiltrosVacantes,
  type FiltrosVacantes,
  SECTORES,
  SUELDOS_DE_BUSQUEDA,
  TURNOS,
} from "@inarimex/esquemas";
import { Campo, clasesBoton } from "@inarimex/ui";
import { data, Form, Link, useLocation, useNavigation, useSubmit } from "react-router";
import {
  calcularProgreso,
  type ListaDeVacantes,
  leerCursor,
} from "../../../server/dominios/candidato";
import { ListaConMas } from "../../features/busqueda/ListaConMas";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { Seleccion } from "../../features/cv/Seleccion";
import { conComasDeMiles, ejemplosDe, NOMBRE_SECTOR, NOMBRE_TURNO } from "../../features/cv/textos";
import { EsperaColita } from "../../features/recorrido/Esperas";
import { SIN_VACANTES_PARA_TI } from "../../features/recorrido/textos";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { urlDeLogo } from "../../features/vacantes/Marca";
import { NOMBRE_CONTRATO } from "../../features/vacantes/textos";
import type { Route } from "./+types/vacantes";
import {
  busquedaDelCandidato,
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  guardadasDelCandidato,
} from "./acceso.server";

// RF-30 · Vacantes para ti (de 40 % o más; el resto en "Ver otras vacantes", D-131), y RF-31 ·
// Buscar y filtrar. Los filtros viven en la URL (formulario GET) para poder compartir la búsqueda.
// Llegan de 20 en 20 y la base busca en todas (D-181).
// PENDIENTE: filtro por distancia (espera el catálogo de municipios con coordenadas de C).

export function meta() {
  return [{ title: "Vacantes para ti · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const enLaUrl = new URL(request.url).searchParams;
  const filtros = esquemaFiltrosVacantes.parse(Object.fromEntries(enLaUrl));
  const despues = leerCursor(enLaUrl.get("despues"));
  const [cv, guardadas] = await Promise.all([
    cvDelCandidato(request, env, acceso),
    guardadasDelCandidato(env, acceso).ids(),
  ]);
  const lista = await busquedaDelCandidato(env, acceso).lista(cv, filtros, despues);
  return data(
    {
      guardadas,
      filtros,
      modo: lista.modo,
      hayOtras: lista.hayOtras,
      total: lista.total,
      pagina: despues && enLaUrl.get("despues"),
      siguiente: lista.siguiente,
      tuSector: cv.sector,
      municipios: lista.municipios,
      completo: calcularProgreso(cv).completo,
      vacantes: lista.vacantes.map((v) => ({
        id: v.id,
        titulo: v.titulo,
        empresaNombre: v.empresaNombre,
        municipio: v.municipio,
        sueldoMin: v.sueldoMin,
        sueldoMax: v.sueldoMax,
        turno: v.turno,
        logoUrl: urlDeLogo(v.id, v.empresaTieneLogo),
        porcentaje: v.porcentaje,
        otroSector: v.porcentaje === null,
      })),
    },
    { headers: acceso.encabezados },
  );
}

/** Cuántos filtros hay puestos dentro de "Más filtros" (la palabra clave va aparte). */
function filtrosExtra(f: FiltrosVacantes): number {
  return [f.sector, f.municipio, f.turno, f.contrato, f.sueldo, f.semana].filter(Boolean).length;
}

function Buscador({
  filtros,
  tuSector,
  municipios,
  esPrincipal,
}: {
  filtros: FiltrosVacantes;
  tuSector: keyof typeof NOMBRE_SECTOR | null;
  municipios: string[];
  /** false cuando la pantalla ya tiene otro botón principal. */
  esPrincipal: boolean;
}) {
  const extra = filtrosExtra(filtros);
  const navegacion = useNavigation();
  const enviar = useSubmit();
  const buscandoAhora =
    navegacion.state === "loading" && navegacion.location.pathname === "/candidato/vacantes";
  return (
    <Form
      method="get"
      className="flex flex-col gap-3"
      role="search"
      // Sin JavaScript también funciona; con él, la URL lleva solo los filtros que se usaron.
      onSubmit={(e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        const limpios = new URLSearchParams();
        for (const [clave, valor] of datos) {
          if (typeof valor === "string" && valor.trim()) limpios.append(clave, valor.trim());
        }
        enviar(limpios, { method: "get" });
      }}
    >
      <Campo
        etiqueta="Buscar por puesto, empresa o habilidad"
        name="q"
        type="search"
        defaultValue={filtros.q ?? ""}
        placeholder={ejemplosDe(tuSector).puesto}
        maxLength={80}
        enterKeyHint="search"
      />
      <details
        open={extra > 0}
        className="rounded-tarjeta border border-mist bg-paper-2 open:pb-4 [&_summary::-webkit-details-marker]:hidden"
      >
        <summary className="flex min-h-11 cursor-pointer items-center justify-between px-4 font-semibold text-navy">
          {extra > 0 ? `Más filtros (${extra})` : "Más filtros"}
          <span aria-hidden="true" className="text-sky-600">
            ▾
          </span>
        </summary>
        <div className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-1">
          <Seleccion
            etiqueta="Sector"
            name="sector"
            defaultValue={filtros.sector ?? ""}
            vacio={tuSector ? `Tu sector (${NOMBRE_SECTOR[tuSector]})` : "Elige un sector"}
            opciones={[
              ...SECTORES.filter((s) => s !== tuSector).map((s) => ({
                valor: s,
                texto: NOMBRE_SECTOR[s],
              })),
              { valor: "todos", texto: "Todos los sectores" },
            ]}
          />
          <Seleccion
            etiqueta="Municipio o alcaldía"
            name="municipio"
            defaultValue={filtros.municipio ?? ""}
            vacio="Cualquiera"
            opciones={municipios.map((m) => ({ valor: m, texto: m }))}
          />
          <Seleccion
            etiqueta="Turno"
            name="turno"
            defaultValue={filtros.turno ?? ""}
            vacio="Cualquiera"
            opciones={TURNOS.map((t) => ({ valor: t, texto: NOMBRE_TURNO[t] }))}
          />
          <Seleccion
            etiqueta="Que pague al menos"
            name="sueldo"
            defaultValue={filtros.sueldo ? String(filtros.sueldo) : ""}
            vacio="Cualquier sueldo"
            opciones={SUELDOS_DE_BUSQUEDA.map((n) => ({
              valor: String(n),
              texto: `$${conComasDeMiles(String(n))} al mes`,
            }))}
          />
          <Seleccion
            etiqueta="Tipo de contrato"
            name="contrato"
            defaultValue={filtros.contrato ?? ""}
            vacio="Cualquiera"
            opciones={CONTRATOS.map((c) => ({ valor: c, texto: NOMBRE_CONTRATO[c] }))}
          />
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 self-end font-medium text-navy">
            <input
              type="checkbox"
              name="semana"
              value="1"
              defaultChecked={filtros.semana}
              className="size-5 accent-navy"
            />
            Publicadas esta semana
          </label>
        </div>
      </details>
      <button
        type="submit"
        className={clasesBoton(esPrincipal ? "principal" : "contorno", true)}
        disabled={buscandoAhora}
      >
        Buscar
      </button>
      {buscandoAhora && <EsperaColita texto="Buscando vacantes…" />}
    </Form>
  );
}

const TITULO: Record<ListaDeVacantes["modo"], string> = {
  busqueda: "Buscar vacantes",
  sector: "Vacantes para ti",
  para_ti: "Vacantes para ti",
  otras: "Otras vacantes",
};

const VACIA: Record<ListaDeVacantes["modo"], string> = {
  busqueda:
    "No encontré vacantes con esos filtros. Prueba quitando alguno o buscando en todos los sectores.",
  sector:
    "Por ahora no hay vacantes de tu sector. En cuanto salga una que te quede, te aviso por correo.",
  para_ti:
    "Por ahora no hay vacantes de tu sector. En cuanto salga una que te quede, te aviso por correo.",
  otras: "Por ahora no hay más vacantes. Las que van contigo están en Vacantes para ti.",
};

export default function Vacantes({ loaderData }: Route.ComponentProps) {
  const { filtros, modo, hayOtras, tuSector, municipios, completo, vacantes, guardadas } =
    loaderData;
  const { total, pagina, siguiente } = loaderData;
  const { search } = useLocation();
  const buscando = modo === "busqueda";
  // Ninguna llega a 40 %: "Ver otras vacantes" es lo que sigue.
  const soloOtras = modo === "para_ti" && vacantes.length === 0 && hayOtras;
  const guardada = new Set(guardadas);
  const sinSector = tuSector === null && !filtros.sector;
  return (
    <MarcoCandidato pestana="vacantes" amplio>
      {modo === "otras" && (
        <Link
          to="/candidato/vacantes"
          className="inline-flex min-h-11 items-center self-start text-sky-600 hover:underline"
        >
          ← Vacantes para ti
        </Link>
      )}
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold text-navy">{TITULO[modo]}</h1>
          <Link
            to="/candidato/vacantes/guardadas"
            className="inline-flex min-h-11 items-center font-semibold text-sky-600 hover:underline"
          >
            {guardadas.length > 0 ? `Guardadas (${guardadas.length})` : "Guardadas"}
          </Link>
        </div>
        {!buscando && vacantes.length > 0 && (
          <p className="text-ink-soft">
            {modo === "otras"
              ? "Coinciden menos con tu CV. Primero las de tu sector."
              : "Primero las que más te quedan."}
          </p>
        )}
      </header>

      {sinSector ? (
        <div className="flex flex-col gap-4">
          <ZorroDice>
            Dime en qué sector quieres trabajar y te muestro las vacantes que te quedan.
          </ZorroDice>
          <Link to="/candidato/cv/datos" className={clasesBoton("principal", true)}>
            Completar mis datos
          </Link>
        </div>
      ) : (
        // En computadora, el buscador a la izquierda y los resultados a la derecha (D-037).
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-10">
          <Buscador
            filtros={filtros}
            tuSector={tuSector}
            municipios={municipios}
            esPrincipal={!soloOtras}
          />
          <div className="flex flex-col gap-6">
            {buscando && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-navy" aria-live="polite">
                  {total === 1 ? "1 vacante" : `${total} vacantes`}
                </p>
                <Link
                  to="/candidato/vacantes"
                  className="inline-flex min-h-11 items-center font-semibold text-sky-600 hover:underline"
                >
                  Quitar filtros
                </Link>
              </div>
            )}

            {vacantes.length === 0 ? (
              <ZorroDice>{soloOtras ? SIN_VACANTES_PARA_TI : VACIA[modo]}</ZorroDice>
            ) : (
              <>
                {!completo && (
                  <ZorroDice>
                    Termina tu CV y te muestro mejor qué tanto te queda cada vacante.
                  </ZorroDice>
                )}
                <ListaConMas
                  key={search}
                  primera={{ pagina, vacantes, siguiente }}
                  guardadas={guardada}
                />
              </>
            )}

            {modo === "para_ti" && hayOtras && (
              <Link
                to="/candidato/vacantes?otras=1"
                className={clasesBoton(soloOtras ? "principal" : "contorno", true)}
              >
                Ver otras vacantes
              </Link>
            )}
          </div>
        </div>
      )}
    </MarcoCandidato>
  );
}
