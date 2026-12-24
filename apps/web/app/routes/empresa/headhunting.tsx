import { esquemaHeadhunting, esquemaResponderTerna, SECTORES } from "@inarimex/esquemas";
import { Aviso, Boton, unir } from "@inarimex/ui";
import { data, Form, redirect } from "react-router";
import { servicioDeHeadhunting } from "../../../server/dominios/empresa";
import { datosDeFormulario, NoEncontrado, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NOMBRE_SECTOR } from "../../features/vacantes/textos";
import type { Route } from "./+types/headhunting";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// RF-70 / RF-72 · Headhunting: la empresa pide a InariMex que busque un perfil difícil, y Luis arma
// una terna de 3 personas que la empresa revisa aquí mismo.

export function meta() {
  return [{ title: "Headhunting · InariMex" }];
}

export const headers = encabezadosPrivados;

const ESTADO: Record<string, { texto: string; clase: string }> = {
  recibida: { texto: "Recibida", clase: "bg-sky-100 text-navy" },
  en_busqueda: { texto: "En búsqueda", clase: "bg-sky-200 text-navy" },
  terna_lista: { texto: "Terna lista", clase: "bg-orange-100 text-orange-texto" },
  cerrada: { texto: "Cerrada", clase: "bg-navy text-paper-2" },
  cancelada: { texto: "Cancelada", clase: "border border-mist text-ink-muted" },
};

const campo =
  "rounded-campo border border-mist bg-paper-2 px-3 py-2 text-navy focus-visible:outline-3 focus-visible:outline-sky-500";

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const hh = servicioDeHeadhunting(acceso.sesion, env);
    const { solicitudes, sucursales } = await hh.panel();
    const conTerna = solicitudes.filter((s) => s.estado === "terna_lista");
    const ternas = Object.fromEntries(
      await Promise.all(conTerna.map(async (s) => [s.id, await hh.terna(s.id)] as const)),
    );
    const hecho = new URL(request.url).searchParams.get("hecho") === "1";
    return data(
      { empresa: empresa.nombreComercial, solicitudes, sucursales, ternas, hecho },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const form = await request.formData();
    const intent = String(form.get("intent") ?? "");
    const hh = servicioDeHeadhunting(acceso.sesion, env);

    if (intent === "crear") {
      await hh.crear(validar(esquemaHeadhunting, datosDeFormulario(form)));
    } else if (intent === "responder") {
      const d = validar(esquemaResponderTerna, datosDeFormulario(form));
      await hh.responderTerna(d.solicitudId, d.posicion, d.respuesta);
    } else throw new NoEncontrado();

    return redirect("/empresa/headhunting?hecho=1", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function Headhunting({ loaderData, actionData }: Route.ComponentProps) {
  const { solicitudes, sucursales, ternas, hecho } = loaderData;
  const error =
    actionData && "error" in actionData && typeof actionData.error === "string"
      ? actionData.error
      : null;

  return (
    <MarcoEmpresa
      empresa={loaderData.empresa}
      titulo="Headhunting"
      detalle="¿Un puesto difícil de cubrir? Pídenos que lo busquemos y te presentamos una terna."
    >
      {hecho && <Aviso tono="exito">Listo. Lo revisamos y te avisamos por aquí.</Aviso>}
      {error && <Aviso tono="error">{error}</Aviso>}

      {solicitudes.length > 0 && (
        <ul className="flex flex-col gap-3">
          {solicitudes.map((s) => {
            const info = ESTADO[s.estado] ?? { texto: s.estado, clase: "bg-sky-100 text-navy" };
            const terna = ternas[s.id] ?? [];
            return (
              <li
                key={s.id}
                className="flex flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <h3 className="font-semibold text-navy">{s.puesto}</h3>
                    <p className="text-sm text-ink-soft">
                      {NOMBRE_SECTOR[s.sector]} · {s.plazas} {s.plazas === 1 ? "plaza" : "plazas"}
                    </p>
                  </div>
                  <span
                    className={unir("rounded-full px-2.5 py-0.5 text-sm font-medium", info.clase)}
                  >
                    {info.texto}
                  </span>
                </div>
                {terna.length > 0 && (
                  <div className="flex flex-col gap-2 border-t border-mist pt-3">
                    <p className="text-sm font-medium text-navy">Tu terna</p>
                    {terna.map((p) => (
                      <div
                        key={p.posicion}
                        className="rounded-campo border border-mist bg-paper p-3"
                      >
                        <p className="font-medium text-navy">{p.nombre}</p>
                        <p className="whitespace-pre-line text-sm text-ink-soft">{p.resumen}</p>
                        {p.respuesta ? (
                          <p className="mt-1 text-sm font-medium text-navy">
                            {p.respuesta === "interesa" ? "Te interesa" : "No te interesa"}
                          </p>
                        ) : (
                          <div className="mt-2 flex gap-2">
                            {(["interesa", "no_interesa"] as const).map((r) => (
                              <Form key={r} method="post">
                                <input type="hidden" name="intent" value="responder" />
                                <input type="hidden" name="solicitudId" value={s.id} />
                                <input type="hidden" name="posicion" value={p.posicion} />
                                <input type="hidden" name="respuesta" value={r} />
                                <Boton
                                  type="submit"
                                  variante={r === "interesa" ? "secundario" : "contorno"}
                                >
                                  {r === "interesa" ? "Me interesa" : "No, gracias"}
                                </Boton>
                              </Form>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {sucursales.length === 0 ? (
        <Aviso tono="atencion">
          Primero registra y verifica una sucursal para pedir headhunting.
        </Aviso>
      ) : (
        <details className="rounded-tarjeta border border-mist bg-paper-2 p-4">
          <summary className="min-h-11 cursor-pointer font-medium text-navy">
            Pedir una búsqueda nueva
          </summary>
          <Form method="post" className="mt-3 flex flex-col gap-3">
            <input type="hidden" name="intent" value="crear" />
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-navy">¿Para cuál sucursal?</span>
              <select name="sucursalId" required className={campo}>
                {sucursales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-navy">Puesto</span>
              <input
                type="text"
                name="puesto"
                required
                minLength={3}
                maxLength={120}
                className={campo}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="font-medium text-navy">Sector</span>
                <select name="sector" required className={campo}>
                  {SECTORES.map((s) => (
                    <option key={s} value={s}>
                      {NOMBRE_SECTOR[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-medium text-navy">Plazas</span>
                <input
                  type="number"
                  name="plazas"
                  min={1}
                  max={50}
                  defaultValue={1}
                  className={campo}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-medium text-navy">Sueldo desde (opcional)</span>
                <input type="number" name="sueldoMin" min={1000} className={campo} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-medium text-navy">Sueldo hasta (opcional)</span>
                <input type="number" name="sueldoMax" min={1000} className={campo} />
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-navy">¿Qué buscas y por qué es difícil?</span>
              <textarea
                name="detalles"
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                className={campo}
              />
            </label>
            <Boton type="submit" variante="secundario" className="self-start">
              Enviar solicitud
            </Boton>
          </Form>
        </details>
      )}
    </MarcoEmpresa>
  );
}
