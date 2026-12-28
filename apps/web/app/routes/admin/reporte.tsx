import { esquemaPausa, esquemaResolverReporte, esquemaRevisarRespuesta } from "@inarimex/esquemas";
import { Aviso, Boton, Tarjeta } from "@inarimex/ui";
import type { ReactNode } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeReportes } from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import {
  type EstadoSeguridad,
  fechaHora,
  NOMBRE_ESTADO_REPORTE,
  NOMBRE_REVISION,
  NOMBRE_SEGURIDAD,
} from "../../features/admin/textos";
import { AreaTexto } from "../../features/formularios/AreaTexto";
import { Opciones } from "../../features/formularios/Opciones";
import type { Route } from "./+types/reporte";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
  idDeRuta,
} from "./acceso.server";

// Un reporte: qué contaron, pausar mientras se revisa y cerrarlo (RF-82, RF-100).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Reporte · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export const shouldRevalidate = () => true;

const HECHO: Record<string, string> = {
  pausada: "Listo, quedó en pausa. Le avisé a la empresa.",
  normal: "Listo, ya está activa otra vez. Le avisé a la empresa.",
  cerrado: "Cerré el reporte.",
  corregido: "Cambié el resultado del reporte.",
  leida: "Listo, la marqué como leída.",
};

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const id = idDeRuta(params);
    const servicio = servicioDeReportes(sesion, env);
    const [reporte, evidencias] = await Promise.all([servicio.ver(id), servicio.evidencias(id)]);
    const hecho = HECHO[new URL(request.url).searchParams.get("hecho") ?? ""] ?? null;
    return data({ reporte, evidencias, hecho }, { headers: encabezados });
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
    const servicio = servicioDeReportes(acceso.sesion, env);
    const formulario = datosDeFormulario(await request.formData());
    intento = String(formulario.intento ?? "");
    const listo = (hecho: string) =>
      redirect(`/admin/reportes/${id}?hecho=${hecho}`, { headers: acceso.encabezados });

    if (intento === "vacante" || intento === "sucursal") {
      const pausa = validar(esquemaPausa, { ...formulario, que: intento });
      await servicio.pausar(id, pausa);
      return listo(pausa.estado);
    }
    if (intento === "resolver") {
      await servicio.resolver(id, validar(esquemaResolverReporte, formulario));
      return listo("cerrado");
    }
    if (intento === "corregir") {
      await servicio.corregir(id, validar(esquemaResolverReporte, formulario));
      return listo("corregido");
    }
    if (intento === "respuesta") {
      const { respuesta } = validar(esquemaRevisarRespuesta, formulario);
      await servicio.revisarRespuesta(id, respuesta);
      return listo("leida");
    }
    throw new EntradaInvalida({ formulario: "No reconocemos esa acción" });
  } catch (error) {
    const r = errorConEncabezados(error, encabezados);
    return data({ ...r.data, intento }, r.init ?? undefined);
  }
}

const ENLACE =
  "inline-flex min-h-11 items-center break-words text-sky-600 underline underline-offset-4";

function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-ink-muted">{nombre}</dt>
      <dd className="break-words text-navy">{children}</dd>
    </div>
  );
}

type Errores = { error?: string; campos?: Record<string, string | undefined> } | undefined;

/** Pausar o reactivar la vacante o la sucursal del reporte. */
function Pausa({
  que,
  parte,
  errores,
  guardando,
}: {
  que: "vacante" | "sucursal";
  parte: { nombre: string | null; seguridad: EstadoSeguridad };
  errores: Errores;
  guardando: boolean;
}) {
  const activa = parte.seguridad === "normal";
  const accion = `${activa ? "Pausar" : "Reactivar"} la ${que}`;
  return (
    <details
      open={!activa || !!errores}
      className="rounded-tarjeta border border-mist bg-paper-2 p-4 sm:px-6"
    >
      <summary className="min-h-11 cursor-pointer content-center font-semibold text-navy">
        {accion}
      </summary>
      <Form
        key={parte.seguridad}
        method="post"
        noValidate
        className="mt-3 flex flex-col items-start gap-5 [&>*]:w-full"
      >
        <p className="text-ink-soft">
          {!activa
            ? "Está en pausa. Al reactivarla recupera los días que estuvo oculta."
            : que === "vacante"
              ? "Los candidatos dejan de verla mientras revisas. Lo demás de la empresa sigue igual."
              : "Se ocultan todas sus vacantes y su equipo no puede abrir los datos de sus postulantes."}
        </p>
        {errores?.error && !errores.campos?.nota && <Aviso tono="error">{errores.error}</Aviso>}
        <input type="hidden" name="intento" value={que} />
        <input type="hidden" name="estado" value={activa ? "pausada" : "normal"} />
        <AreaTexto
          etiqueta={activa ? "Motivo" : "Motivo (opcional)"}
          ayuda="Le llega a la empresa: no digas quién la reportó."
          name="nota"
          rows={2}
          maximo={500}
          error={errores?.campos?.nota}
        />
        <Boton type="submit" variante="contorno" cargando={guardando}>
          {accion}
        </Boton>
      </Form>
    </details>
  );
}

type Resultado = "procede" | "no_procede";
const OTRO: Record<Resultado, Resultado> = { procede: "no_procede", no_procede: "procede" };

/** Lo que se decidió, sus cambios y cómo corregirlo. */
function Cerrado({
  reporte: r,
  errores,
  guardando,
}: {
  reporte: Route.ComponentProps["loaderData"]["reporte"];
  errores: Errores;
  guardando: boolean;
}) {
  if (r.estado === "abierto") return null;
  const cambio = OTRO[r.estado];
  const primero = r.correcciones[0];
  const decisiones = [
    {
      id: 0,
      estado: primero ? OTRO[primero.estado] : r.estado,
      nota: r.nota,
      fecha: r.resueltoEn,
    },
    ...r.correcciones,
  ];
  const accion = `Cambiar a "${NOMBRE_ESTADO_REPORTE[cambio]}"`;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Qué se decidió</h2>
      <ol className="flex flex-col gap-4">
        {decisiones.map((d) => (
          <li key={d.id}>
            <p className="font-medium text-navy">
              {`${d.id === 0 ? "" : "Cambió a: "}${NOMBRE_ESTADO_REPORTE[d.estado]}`}
            </p>
            <p className="break-words whitespace-pre-wrap text-ink-soft">{d.nota}</p>
            {d.fecha && <p className="text-sm text-ink-muted">{fechaHora(d.fecha)}</p>}
          </li>
        ))}
      </ol>
      <details
        key={r.estado}
        open={!!errores}
        className="rounded-tarjeta border border-mist bg-paper-2 p-4 sm:px-6"
      >
        <summary className="min-h-11 cursor-pointer content-center font-semibold text-navy">
          {accion}
        </summary>
        <Form
          method="post"
          noValidate
          className="mt-3 flex flex-col items-start gap-5 [&>*]:w-full"
        >
          <p className="text-ink-soft">
            Lo que se decidió antes se queda aquí. Cambiarlo no pausa ni reactiva nada.
          </p>
          {errores?.error && !errores.campos?.nota && !errores.campos?.mensaje && (
            <Aviso tono="error">{errores.error}</Aviso>
          )}
          <input type="hidden" name="intento" value="corregir" />
          <input type="hidden" name="resultado" value={cambio} />
          <AreaTexto
            etiqueta="Por qué cambia"
            ayuda="Es una nota interna. Solo la ven los administradores."
            name="nota"
            rows={2}
            maximo={500}
            error={errores?.campos?.nota}
          />
          {r.tipo === "vacante" && (
            <AreaTexto
              etiqueta="Mensaje para la empresa (opcional)"
              ayuda="Le llega por correo. No digas quién la reportó."
              name="mensaje"
              rows={2}
              maximo={500}
              error={errores?.campos?.mensaje}
            />
          )}
          <Boton type="submit" variante="contorno" cargando={guardando}>
            Cambiar el resultado
          </Boton>
        </Form>
      </details>
    </section>
  );
}

export default function RevisarReporte({ loaderData, actionData }: Route.ComponentProps) {
  const { reporte: r, evidencias, hecho } = loaderData;
  const enCurso = useNavigation().formData?.get("intento");
  const errores = (intento: string) => (actionData?.intento === intento ? actionData : undefined);
  const deCierre = errores("resolver");
  const deVacante = r.tipo === "vacante";
  const abierto = r.estado === "abierto";
  const ultima = r.respuestas.at(-1);

  return (
    <MarcoAdmin
      titulo={r.motivo}
      detalle={`${NOMBRE_REVISION[`reporte_${r.nivel}`]} · ${NOMBRE_ESTADO_REPORTE[r.estado]}`}
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      {hecho && !actionData && <Aviso tono="exito">{hecho}</Aviso>}
      <Tarjeta>
        <div className="flex flex-col gap-5">
          <div>
            <h2 className="text-sm text-ink-muted">Qué contó</h2>
            <p className="break-words whitespace-pre-wrap text-navy">
              {r.relato ?? "Lo que escribió se borró junto con su cuenta."}
            </p>
            {evidencias === null && (
              <p className="mt-2 text-ink-soft">
                No pudimos revisar si mandó fotos. Vuelve a cargar la página.
              </p>
            )}
            {!!evidencias?.length && (
              <ul className="mt-2 flex flex-wrap gap-x-6">
                {evidencias.map((archivo, i) => (
                  <li key={archivo}>
                    <a
                      href={`/admin/reportes/${r.id}/evidencia/${archivo}`}
                      target="_blank"
                      rel="noreferrer"
                      className={ENLACE}
                    >
                      {`Ver foto ${i + 1}`}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {!deVacante && (
              <Dato nombre="Candidato reportado">
                {r.candidato ? (
                  <Link to={`/admin/usuarios/${r.candidato.id}`} className={ENLACE}>
                    {r.candidato.nombre ?? "Sin nombre"}
                  </Link>
                ) : (
                  "Ya borró su cuenta"
                )}
              </Dato>
            )}
            <Dato nombre={deVacante ? "Empresa reportada" : "Empresa"}>
              <Link to={`/admin/empresas/${r.empresa.id}`} className={ENLACE}>
                {r.empresa.nombre}
              </Link>
              {r.empresa.seguridad !== "normal" && ` · ${NOMBRE_SEGURIDAD[r.empresa.seguridad]}`}
            </Dato>
            {r.vacante && (
              <Dato nombre="Vacante">
                {[
                  r.vacante.nombre,
                  r.sucursal?.nombre && `sucursal ${r.sucursal.nombre}`,
                  r.vacante.seguridad !== "normal" && NOMBRE_SEGURIDAD[r.vacante.seguridad],
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Dato>
            )}
            {r.ocurrioEn && (
              <Dato nombre="Cuándo pasó">{r.ocurrioEn.split("-").reverse().join("/")}</Dato>
            )}
            <Dato nombre="Lo mandó">
              {r.reporta ? (
                <Link to={`/admin/usuarios/${r.reporta.id}`} className={ENLACE}>
                  {r.reporta.nombre ?? "Sin nombre"}
                </Link>
              ) : (
                "Alguien que ya borró su cuenta"
              )}
              <span className="block text-sm text-ink-muted">{fechaHora(r.creadoEn)}</span>
            </Dato>
          </dl>
          {r.otros > 0 && (
            <p className="font-medium text-navy">
              {`${r.otros === 1 ? "Otra persona reportó" : `Otras ${r.otros} personas reportaron`} ${deVacante ? "algo de la misma sucursal" : "a este candidato"} en los últimos 90 días.`}
            </p>
          )}
          {r.descartadosDeQuienReporta > 0 && (
            <p className="text-ink-soft">
              {`De quien lo mandó, ${r.descartadosDeQuienReporta === 1 ? "1 reporte anterior no procedió" : `${r.descartadosDeQuienReporta} reportes anteriores no procedieron`}.`}
            </p>
          )}
        </div>
      </Tarjeta>

      {ultima && (
        <section className="flex flex-col items-start gap-4 [&>*]:w-full">
          <h2 className="text-xl font-semibold">Qué contestó la empresa</h2>
          <ul className="flex flex-col gap-3">
            {r.respuestas.map((a) => (
              <li key={a.id} className="rounded-tarjeta border border-mist bg-paper-2 p-4 sm:px-6">
                <p className="break-words whitespace-pre-wrap text-navy">{a.texto}</p>
                <p className="mt-2 text-sm break-words text-ink-muted">
                  {[a.nombre, fechaHora(a.fecha), a.nueva && "Sin leer"]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
          {errores("respuesta")?.error && <Aviso tono="error">{errores("respuesta")?.error}</Aviso>}
          {ultima.nueva && (
            <Form method="post" className="flex flex-col items-start gap-3">
              <p className="text-ink-soft">
                Si te convence, aquí abajo puedes reactivar lo que pausaste y cambiar el resultado.
                Marcarla como leída solo la quita de tus pendientes.
              </p>
              <input type="hidden" name="intento" value="respuesta" />
              <input type="hidden" name="respuesta" value={ultima.id} />
              <Boton type="submit" cargando={enCurso === "respuesta"}>
                Marcar como leída
              </Boton>
            </Form>
          )}
        </section>
      )}

      {deVacante && (
        <div className="flex flex-col gap-3">
          {(["vacante", "sucursal"] as const).map((que) => {
            const parte = r[que];
            return (
              parte && (
                <Pausa
                  key={que}
                  que={que}
                  parte={parte}
                  errores={errores(que)}
                  guardando={enCurso === que}
                />
              )
            );
          })}
          <p className="text-ink-soft">
            {"Si el problema es toda la empresa, "}
            <Link to={`/admin/empresas/${r.empresa.id}`} className={ENLACE}>
              páusala o suspéndela
            </Link>
            .
          </p>
        </div>
      )}
      {!deVacante && r.candidato && (
        <p className="text-ink-soft">
          {"Si es grave, "}
          <Link to={`/admin/usuarios/${r.candidato.id}`} className={ENLACE}>
            suspende su cuenta
          </Link>
          . No le decimos quién lo reportó ni se lo contamos a otra empresa.
        </p>
      )}

      {abierto ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Cerrar el reporte</h2>
          <p className="text-ink-soft">
            {`Cerrarlo no pausa ni reactiva nada: eso lo haces ${deVacante ? "arriba" : "desde su cuenta"}.`}
          </p>
          <Form method="post" noValidate className="flex flex-col gap-5">
            {deCierre?.error && !deCierre.campos?.resultado && !deCierre.campos?.nota && (
              <Aviso tono="error">{deCierre.error}</Aviso>
            )}
            <input type="hidden" name="intento" value="resolver" />
            <Opciones
              leyenda="Elige una"
              nombre="resultado"
              opciones={[
                { valor: "procede", texto: "Sí pasó", detalle: "Queda en su historial" },
                {
                  valor: "no_procede",
                  texto: "No procede",
                  detalle: "No se comprobó o no era un motivo",
                },
              ]}
              marcadas={[]}
              error={deCierre?.campos?.resultado}
            />
            <AreaTexto
              etiqueta="Qué revisaste y qué decidiste"
              ayuda="Es una nota interna. Solo la ven los administradores."
              name="nota"
              rows={2}
              maximo={500}
              error={deCierre?.campos?.nota}
            />
            {deVacante && (
              <AreaTexto
                etiqueta="Mensaje para la empresa (opcional)"
                ayuda="Le llega por correo. No digas quién la reportó."
                name="mensaje"
                rows={2}
                maximo={500}
                error={deCierre?.campos?.mensaje}
              />
            )}
            <Boton type="submit" cargando={enCurso === "resolver"}>
              Cerrar reporte
            </Boton>
          </Form>
        </section>
      ) : (
        <Cerrado reporte={r} errores={errores("corregir")} guardando={enCurso === "corregir"} />
      )}
    </MarcoAdmin>
  );
}
