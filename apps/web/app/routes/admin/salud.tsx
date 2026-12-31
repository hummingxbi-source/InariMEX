import { data } from "react-router";
import { saludDeLaApp } from "../../../server/dominios/plataforma";
import { conComas } from "../../features/admin/Graficas";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import { fechaHora } from "../../features/admin/textos";
import type { Route } from "./+types/salud";
import { encabezadosPrivados, entrarComoAdmin, errorDeCarga } from "./acceso.server";

// Qué tan rápida es la app para las personas y qué les falla (RNF-10, RNF-53, D-126). Solo se consulta.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Salud de la app · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    return data(await saludDeLaApp(sesion, env), { headers: encabezados });
  } catch (error) {
    return errorDeCarga(error);
  }
}

const segundos = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const MEDIDAS = {
  LCP: {
    titulo: "Tarda en aparecer",
    detalle: "Desde que abren la app hasta ver lo principal.",
    meta: 2500,
    texto: segundos,
  },
  INP: {
    titulo: "Tarda en responder",
    detalle: "Desde que tocan algo hasta que cambia la pantalla.",
    meta: 200,
    texto: (ms: number) => `${ms} ms`,
  },
  CLS: {
    titulo: "Se mueve sola",
    detalle: "Cuánto brinca el contenido mientras carga. 0 es nada.",
    meta: 0.1,
    texto: (n: number) => n.toFixed(2),
  },
};

const NO_SALIO: Record<string, string> = {
  rebote: "Rebotaron: ese buzón no existe",
  queja: "Los marcaron como no deseados",
  direccion_bloqueada: "No se mandaron: ya habían rebotado antes",
  caducado: "Esperaron más de 3 días",
  sin_respuesta: "El servicio de correo no contestó",
};

const TAREA: Record<string, string> = {
  correos: "Mandar los correos",
  vacantes: "Vencer vacantes y mandar los resúmenes",
  limpieza: "Borrar los datos vencidos",
  "lista 69-B": "Actualizar la lista 69-B del SAT",
  administradores: "Avisar a los administradores",
};

const INTENTO = {
  contrasena: "Contraseña equivocada",
  codigo: "Código del correo equivocado",
  segundo_factor: "Código de administrador equivocado",
};

const visitas = (n: number) => (n === 1 ? "1 visita" : `${conComas(n)} visitas`);

export default function Salud({ loaderData }: Route.ComponentProps) {
  const {
    velocidad,
    lentas,
    errores,
    errores_servidor: erroresServidor,
    tareas,
    intentos,
    correos,
  } = loaderData;
  return (
    <MarcoAdmin
      titulo="Salud de la app"
      detalle="Qué tan rápida es para las personas y qué les falla."
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-xl font-semibold">Velocidad</h2>
          <p className="text-ink-soft">
            Últimos 28 días. A 3 de cada 4 visitas les va así o mejor.
          </p>
        </div>
        <ul className="flex flex-col divide-y divide-mist border-y border-mist">
          {velocidad.map(({ que, p75, cuantas }) => {
            const { titulo, detalle, meta, texto } = MEDIDAS[que];
            return (
              <li key={que} className="flex items-start justify-between gap-4 py-4">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="font-semibold text-navy">{titulo}</span>
                  <span className="text-ink-soft">{detalle}</span>
                  <span className="text-sm text-ink-muted">
                    {`Meta: menos de ${texto(meta)} · ${visitas(cuantas)}`}
                  </span>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 tabular-nums">
                  <span className="text-xl font-semibold text-navy">
                    {p75 === null ? "Sin datos" : texto(p75)}
                  </span>
                  {p75 !== null && (
                    <span className={p75 <= meta ? "text-ink-soft" : "text-orange-texto"}>
                      {p75 <= meta ? "Dentro de la meta" : "Fuera de la meta"}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {lentas.length > 0 && (
          <div className="flex flex-col gap-1">
            <h3 className="font-semibold text-navy">Pantallas que tardan más de 2.5 s</h3>
            <ul className="flex flex-col text-ink-soft">
              {lentas.map((l) => (
                <li key={l.ruta} className="break-words">
                  {`${l.ruta}: ${segundos(l.p75)} (${visitas(l.cuantas)})`}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <Errores titulo="Errores en el servidor" errores={erroresServidor} />
      <Errores titulo="Errores en el navegador" errores={errores} />

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-xl font-semibold">Tareas automáticas</h2>
          <p className="text-ink-soft">Cuándo terminó bien cada una por última vez.</p>
        </div>
        <ul className="flex flex-col divide-y divide-mist border-y border-mist">
          {tareas.map((t) => (
            <li key={t.nombre} className="flex items-start justify-between gap-4 py-3">
              <div className="flex min-w-0 flex-col">
                <span className="text-navy">{TAREA[t.nombre] ?? t.nombre}</span>
                <span className="text-sm text-ink-muted">{fechaHora(t.ultima_vez)}</span>
              </div>
              <span className={`shrink-0 ${t.atrasada ? "text-orange-texto" : "text-ink-soft"}`}>
                {t.atrasada ? "Detenida" : "Al corriente"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-xl font-semibold">Intentos de entrar que fallaron</h2>
          <p className="text-ink-soft">
            Últimos 7 días. Si hay muchos en una hora, les llega un correo a los administradores.
          </p>
        </div>
        <ul className="flex flex-col divide-y divide-mist border-y border-mist">
          {intentos.map((i) => (
            <Renglon
              key={i.tipo}
              texto={INTENTO[i.tipo]}
              cuantos={i.semana}
              ayuda={i.dia > 0 ? `${conComas(i.dia)} en las últimas 24 horas.` : undefined}
            />
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Correos</h2>
        <ul className="flex flex-col divide-y divide-mist border-y border-mist">
          <Renglon
            texto="Llevan más de 15 minutos esperando"
            cuantos={correos.atrasados}
            ayuda={correos.atrasados > 0 ? "El envío puede estar detenido." : undefined}
          />
          {correos.fallidos.map((f) => (
            <Renglon
              key={f.motivo}
              texto={NO_SALIO[f.motivo] ?? `No salieron (${f.motivo})`}
              cuantos={f.cuantos}
              ayuda="En los últimos 7 días."
            />
          ))}
          <Renglon texto="Direcciones a las que ya no se escribe" cuantos={correos.bloqueados} />
        </ul>
      </section>
    </MarcoAdmin>
  );
}

type ErrorVisto = {
  ruta: string;
  texto: string;
  donde?: string | null;
  cuantos: number;
  ultima_vez: string;
};

function Errores({ titulo, errores }: { titulo: string; errores: ErrorVisto[] }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-xl font-semibold">{titulo}</h2>
        <p className="text-ink-soft">
          {errores.length > 0
            ? "Los 30 más recientes. Se borran a los 30 días de no verse."
            : "Ninguno en los últimos 30 días."}
        </p>
      </div>
      {errores.length > 0 && (
        <ul className="flex flex-col divide-y divide-mist border-y border-mist">
          {errores.map((e) => (
            <li key={`${e.ruta} ${e.texto}`} className="flex flex-col gap-1 py-4">
              <span className="font-medium break-words text-navy">{e.texto}</span>
              <span className="break-words text-ink-soft">
                {[e.ruta, e.donde].filter(Boolean).join(" · ")}
              </span>
              <span className="text-sm text-ink-muted">
                {`${e.cuantos === 1 ? "1 vez" : `${conComas(e.cuantos)} veces`} · La última, ${fechaHora(e.ultima_vez)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Renglon({
  texto,
  cuantos,
  ayuda,
}: {
  texto: string;
  cuantos: number;
  ayuda?: string | undefined;
}) {
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div className="flex min-w-0 flex-col">
        <span className="text-navy">{texto}</span>
        {ayuda && <span className="text-sm text-ink-muted">{ayuda}</span>}
      </div>
      <span className="font-semibold text-navy tabular-nums">{conComas(cuantos)}</span>
    </li>
  );
}
