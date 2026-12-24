import { Aviso, Boton, unir } from "@inarimex/ui";
import { data, Form, redirect } from "react-router";
import { servicioDePlanes } from "../../../server/dominios/empresa";
import { verificarOrigen } from "../../../server/nucleo";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/plan";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// RF-50 / RF-51 · Planes y prueba gratis. Las pantallas y los límites son de B; el cobro recurrente
// (pasarela) lo activa C. PENDIENTE P-08: precios y límites definitivos de Luis (los de abajo son de
// ejemplo, editables sin programar).

export function meta() {
  return [{ title: "Tu plan · InariMex" }];
}

export const headers = encabezadosPrivados;

const ESTADO_PLAN: Record<string, { tono: "info" | "exito" | "atencion"; texto: string }> = {
  sin_plan: { tono: "info", texto: "Todavía no tienes un plan." },
  prueba: { tono: "exito", texto: "Estás en tu prueba gratis." },
  activo: { tono: "exito", texto: "Tu plan está activo." },
  pago_pendiente: { tono: "atencion", texto: "Tienes un pago pendiente." },
  vencido: { tono: "atencion", texto: "Tu plan terminó." },
  en_disputa: { tono: "atencion", texto: "Tu plan está en revisión por una aclaración de pago." },
};

const pesos = (centavos: number) =>
  `$${(centavos / 100).toLocaleString("es-MX", { maximumFractionDigits: 0 })}`;

const limite = (n: number | null, uno: string, muchos: string) =>
  n === null ? `${muchos} ilimitadas` : `${n} ${n === 1 ? uno : muchos}`;

const fechaLarga = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "long",
    timeZone: "America/Mexico_City",
  }).format(new Date(iso));

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const { catalogo, plan } = await servicioDePlanes(acceso.sesion, env).resumen();
    return data(
      { empresa: empresa.nombreComercial, catalogo, plan },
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
    await servicioDePlanes(acceso.sesion, env).activarPrueba(String(form.get("planId") ?? ""));
    return redirect("/empresa/plan?hecho=prueba", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function Plan({ loaderData, actionData }: Route.ComponentProps) {
  const { catalogo, plan } = loaderData;
  const error =
    actionData && "error" in actionData && typeof actionData.error === "string"
      ? actionData.error
      : null;
  const estado = plan ? ESTADO_PLAN[plan.estado] : undefined;
  const puedeProbar = Boolean(plan?.soyDueno && plan.estado === "sin_plan" && !plan.pruebaUsada);

  return (
    <MarcoEmpresa
      empresa={loaderData.empresa}
      titulo="Tu plan"
      detalle="Elige cómo quieres usar InariMex. Empieza con 14 días gratis."
    >
      {error && <Aviso tono="error">{error}</Aviso>}

      {plan && estado && (
        <Aviso tono={estado.tono} titulo={plan.planNombre ? `Plan ${plan.planNombre}` : undefined}>
          <div className="flex flex-col gap-1">
            <span>{estado.texto}</span>
            {plan.estado === "prueba" && plan.venceEn && (
              <span>Tu prueba termina el {fechaLarga(plan.venceEn)}.</span>
            )}
            {(plan.estado === "prueba" || plan.estado === "activo") && (
              <span className="text-sm">
                Vacantes activas: {plan.vacantesActivas}
                {plan.vacantesMax !== null ? ` de ${plan.vacantesMax}` : ""} · CV de la base este
                mes: {plan.perfilesMesUsados}
                {plan.perfilesMes !== null ? ` de ${plan.perfilesMes}` : ""} · Personas en el
                equipo: {plan.usuarios}
                {plan.usuariosMax !== null ? ` de ${plan.usuariosMax}` : ""}
              </span>
            )}
          </div>
        </Aviso>
      )}

      {plan && !plan.soyDueno && plan.estado === "sin_plan" && (
        <p className="text-ink-soft">
          Quien administra la cuenta es quien elige el plan y activa la prueba.
        </p>
      )}

      <ul className="grid gap-4 sm:grid-cols-3">
        {catalogo.map((p) => {
          const actual = plan?.planId === p.id;
          return (
            <li
              key={p.id}
              className={unir(
                "flex flex-col gap-3 rounded-tarjeta border bg-paper-2 p-5",
                actual ? "border-navy ring-2 ring-navy/20" : "border-mist",
              )}
            >
              <div className="flex flex-col">
                <h2 className="text-lg font-semibold text-navy">{p.nombre}</h2>
                <p className="text-2xl font-semibold text-navy tabular-nums">
                  {pesos(p.precioCentavos)}
                  <span className="text-base font-normal text-ink-muted"> + IVA / mes</span>
                </p>
                <p className="text-xs text-ink-muted">Precio de ejemplo (por confirmar)</p>
              </div>
              <ul className="flex grow flex-col gap-1.5 text-ink-soft">
                <li>{limite(p.vacantesMax, "vacante activa", "vacantes activas")}</li>
                <li>{limite(p.perfilesMes, "CV de la base al mes", "CV de la base al mes")}</li>
                <li>{limite(p.usuariosMax, "persona en el equipo", "personas en el equipo")}</li>
                {p.destacadas > 0 && <li>{p.destacadas} vacantes destacadas</li>}
                {p.exploracion && <li>Exploración continua de talento</li>}
              </ul>
              {actual ? (
                <p className="text-center text-sm font-medium text-navy">Tu plan actual</p>
              ) : puedeProbar && p.incluyePrueba ? (
                <Form method="post">
                  <input type="hidden" name="planId" value={p.id} />
                  <Boton type="submit" variante="secundario" anchoCompleto>
                    Probar 14 días gratis
                  </Boton>
                </Form>
              ) : null}
            </li>
          );
        })}
      </ul>

      <p className="text-sm text-ink-muted">
        El pago con tarjeta se activa junto con la pasarela. Por ahora puedes trabajar con tu prueba
        gratis. La factura se genera dentro de InariMex con tus datos fiscales.
      </p>
    </MarcoEmpresa>
  );
}
