import { clasesBoton, unir } from "@inarimex/ui";
import { Form, Link, useNavigation } from "react-router";
import { LogoEmpresa, urlDeLogo } from "../vacantes/Marca";

// Piezas de las invitaciones a postularse (Parte A, RF-116).

export type ResumenInvitacion = {
  id: string;
  vacanteId: string;
  titulo: string;
  empresaNombre: string;
  marca: string;
  logoUrl: string | null;
  /** "Vence en 12 días". Lo arma el servidor. */
  vence: string;
};

const diaDeMexico = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" });
const numeroDeDia = (d: Date) => Date.parse(`${diaDeMexico.format(d)}T00:00:00Z`) / 86_400_000;

/** Cuánto le queda a una invitación, en días del calendario del centro de México. */
export function textoDeVencimiento(venceEn: string, ahora = new Date()): string {
  const dias = numeroDeDia(new Date(venceEn)) - numeroDeDia(ahora);
  if (dias <= 0) return "Vence hoy";
  return dias === 1 ? "Vence mañana" : `Vence en ${dias} días`;
}

/** Lo que la pantalla necesita de una invitación. Se arma en el loader. */
export const aResumenInvitacion = (i: {
  id: string;
  vacanteId: string;
  titulo: string;
  empresaNombre: string;
  marca: string;
  tieneLogo: boolean;
  venceEn: string;
}): ResumenInvitacion => ({
  id: i.id,
  vacanteId: i.vacanteId,
  titulo: i.titulo,
  empresaNombre: i.empresaNombre,
  marca: i.marca,
  logoUrl: urlDeLogo(i.vacanteId, i.tieneLogo),
  vence: textoDeVencimiento(i.venceEn),
});

/** En el Inicio: una empresa la invitó. Toda la tarjeta abre la vacante. */
export function AvisoInvitacion({ i, cuantas }: { i: ResumenInvitacion; cuantas: number }) {
  return (
    <div className="flex flex-col gap-1">
      <Link
        to={`/candidato/vacantes/${i.vacanteId}`}
        className="presionable flex items-center gap-3 rounded-tarjeta bg-orange-200 p-4 text-navy"
      >
        <LogoEmpresa empresa={i.marca} logoUrl={i.logoUrl} />
        <span className="min-w-0 flex-1">
          <span className="block leading-snug font-semibold">
            {i.empresaNombre} te invita a postularte
          </span>
          <span className="block text-sm">
            {i.titulo} · {i.vence}
          </span>
        </span>
      </Link>
      {cuantas > 1 && (
        <Link
          to="/candidato/postulaciones"
          className="inline-flex min-h-11 items-center self-start font-semibold text-sky-600 hover:underline"
        >
          Ver tus {cuantas} invitaciones
        </Link>
      )}
    </div>
  );
}

/** "No me interesa". No pide motivo: la empresa solo ve que no aceptó. */
export function NoMeInteresa({ id, titulo }: { id: string; titulo: string }) {
  const navegacion = useNavigation();
  const accion = `/candidato/invitaciones/${id}/rechazar`;
  return (
    <Form method="post" action={accion}>
      <button
        type="submit"
        aria-label={`No me interesa: ${titulo}`}
        disabled={navegacion.formAction === accion}
        className={clasesBoton("texto")}
      >
        No me interesa
      </button>
    </Form>
  );
}

/** Una invitación en "Mis postulaciones". */
export function TarjetaInvitacion({ i }: { i: ResumenInvitacion }) {
  return (
    <article className="flex flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4">
      <div className="flex items-start gap-3">
        <LogoEmpresa empresa={i.marca} logoUrl={i.logoUrl} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug font-semibold text-navy">{i.titulo}</h3>
          <p className="text-sm text-ink-soft">{i.empresaNombre} te invita a postularte</p>
          <p className="text-sm font-semibold text-orange-texto">{i.vence}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to={`/candidato/vacantes/${i.vacanteId}`}
          className={unir(clasesBoton("contorno"), "flex-1")}
        >
          Ver la vacante
        </Link>
        <NoMeInteresa id={i.id} titulo={i.titulo} />
      </div>
    </article>
  );
}
