import { esquemaCvDatos, SECTORES, type Sector } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { useEffect, useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import {
  busquedaDelToken,
  calcularProgreso,
  servicioDeCv,
} from "../../../server/dominios/candidato";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { AvisoBorrador } from "../../features/cv/AvisoBorrador";
import { FotoCv } from "../../features/cv/FotoCv";
import { guardarConBorrador } from "../../features/cv/guardarConBorrador";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv, rutaSiguiente } from "../../features/cv/PasoCv";
import { ejemplosDe, iniciales } from "../../features/cv/textos";
import { useBorrador } from "../../features/cv/useBorrador";
import { ChipsPuesto } from "../../features/primeros-pasos/ChipsPuesto";
import { PuntosMiniPaso } from "../../features/primeros-pasos/PuntosMiniPaso";
import { TarjetasSector } from "../../features/primeros-pasos/TarjetasSector";
import { Zorro } from "../../features/recorrido/Zorro";
import type { Route } from "./+types/cv-datos";
import {
  cuentaDelBorrador,
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
} from "./acceso.server";

// RF-10, paso 1 · Datos y foto (RF-11). Aquí se piden el celular y el municipio del candidato (RF-01).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Tus datos · Mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const cv = await cvDelCandidato(request, env, { usuario, sesion, encabezados });
  // Lo que buscó antes de registrarse prellena lo que falte (no se guarda hasta que siga).
  const previa = busquedaDelToken(sesion.tokenAcceso);
  return data(
    {
      cuenta: await cuentaDelBorrador({ usuario }),
      porcentaje: calcularProgreso(cv).porcentaje,
      pasosHechos: calcularProgreso(cv).pasos,
      fotoUrl: cv.tieneFoto ? `/candidato/cv/foto?v=${Date.now()}` : null,
      valores: {
        nombre: cv.nombre ?? "",
        correo: cv.correo ?? "",
        celular: cv.celular ?? "",
        municipio: cv.municipio || previa?.municipio || "",
        codigoPostal: cv.codigoPostal ?? "",
        colonia: cv.colonia ?? "",
        sector: cv.sector || previa?.sector || "",
        puestoDeseado: cv.puestoDeseado || previa?.puesto || "",
      },
      /** Para que el zorro diga "ya tengo lo que buscas". */
      traeBusqueda: Boolean(previa && !cv.sector),
    },
    { headers: encabezados },
  );
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const datos = validar(esquemaCvDatos, datosDeFormulario(await request.formData()));
    await servicioDeCv(acceso.sesion, env).guardarDatos(acceso.usuario.id, datos);
    return redirect(rutaSiguiente("datos"), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export function clientAction({ request, serverAction }: Route.ClientActionArgs) {
  return guardarConBorrador(request, serverAction);
}

/** Las 3 preguntas internas del paso 1: datos de contacto, dónde vives y qué buscas. */
const MINI = [
  { titulo: "Tus datos", zorro: "Empecemos por ti. Así te van a contactar las empresas." },
  {
    titulo: "¿Dónde vives?",
    zorro: "Con esto te enseño primero las vacantes que te quedan cerca.",
  },
  { titulo: "¿Qué buscas?", zorro: "Último dato del paso 1. Con esto ya te recomiendo vacantes." },
] as const;

/** En qué pregunta interna está cada campo, para llevarte a la que tiene un error. */
const CAMPO_EN: Record<string, number> = {
  nombre: 0,
  celular: 0,
  municipio: 1,
  codigoPostal: 1,
  colonia: 1,
  sector: 2,
  puestoDeseado: 2,
};

function faltaEn(
  mini: number,
  v: { nombre: string; celular: string; municipio: string; codigoPostal: string },
) {
  if (mini === 0) {
    if (v.nombre.trim().length < 2) return { campo: "nombre", texto: "Escribe tu nombre" };
    if (v.celular.replace(/\D/g, "").replace(/^52(?=\d{10}$)/, "").length !== 10)
      return { campo: "celular", texto: "Escribe tu celular a 10 dígitos" };
  }
  if (mini === 1) {
    if (v.municipio.trim().length < 2)
      return { campo: "municipio", texto: "Escribe tu municipio o alcaldía" };
    if (v.codigoPostal && v.codigoPostal.length !== 5)
      return { campo: "codigoPostal", texto: "El código postal tiene 5 dígitos" };
  }
  return null;
}

export default function CvDatos({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores, traeBusqueda } = loaderData;
  const camposServidor = actionData?.campos ?? {};

  const [mini, setMini] = useState(0);
  const [nombre, setNombre] = useState(valores.nombre);
  const [celular, setCelular] = useState(valores.celular);
  const [municipio, setMunicipio] = useState(valores.municipio);
  const [codigoPostal, setCodigoPostal] = useState(valores.codigoPostal);
  const [sector, setSector] = useState<string>(valores.sector ?? "");
  const [puesto, setPuesto] = useState(valores.puestoDeseado);
  const [faltaLocal, setFaltaLocal] = useState<{ campo: string; texto: string } | null>(null);
  const clave = `${loaderData.cuenta}:datos`;
  const borrador = useBorrador(clave, actionData, mini === MINI.length - 1);
  const ejemplos = ejemplosDe(SECTORES.includes(sector as Sector) ? (sector as Sector) : null);

  // Si el servidor rechazó algo, te lleva a la pregunta donde está.
  useEffect(() => {
    const primero = Object.keys(camposServidor).find((c) => c in CAMPO_EN);
    if (primero) setMini(CAMPO_EN[primero] ?? 0);
  }, [camposServidor]);

  const campos: Record<string, string | undefined> = {
    ...camposServidor,
    ...(faltaLocal ? { [faltaLocal.campo]: faltaLocal.texto } : {}),
  };

  const seguir = () => {
    const falta = faltaEn(mini, { nombre, celular, municipio, codigoPostal });
    setFaltaLocal(falta);
    if (!falta) setMini((m) => m + 1);
  };

  const zorro =
    mini === 0 && traeBusqueda
      ? `¡Ya tengo lo que buscas${puesto ? `: ${puesto}` : ""}${municipio ? ` en ${municipio}` : ""}! Solo me faltan tus datos.`
      : MINI[mini]?.zorro;

  return (
    <MarcoCandidato amplio>
      <PasoCv
        paso="datos"
        porcentaje={loaderData.porcentaje}
        pasosHechos={loaderData.pasosHechos}
        titulo={MINI[mini]?.titulo}
        extra={<PuntosMiniPaso actual={mini} total={MINI.length} />}
        alRegresar={mini > 0 ? () => setMini((m) => m - 1) : undefined}
        descripcion={
          <span key={`zorro-${mini}`} className="zorro-asoma mt-2 flex items-end gap-3">
            <Zorro className="w-11 shrink-0 lg:w-16" />
            <span className="rounded-tarjeta border border-mist bg-paper-2 px-3 py-2 text-base text-ink-soft">
              {zorro}
            </span>
          </span>
        }
      >
        <div className={mini === 0 ? "entra-pregunta" : "hidden"}>
          <FotoCv fotoUrl={loaderData.fotoUrl} iniciales={iniciales(nombre)} />
        </div>
        <Form
          {...borrador.props}
          method="post"
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(evento) => {
            // Enter en una pregunta que no es la última avanza a la siguiente.
            if (mini < MINI.length - 1) {
              evento.preventDefault();
              seguir();
            }
          }}
        >
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          <AvisoBorrador clave={clave} borrador={borrador} />

          <div
            key="mini-0"
            className={mini === 0 ? "entra-pregunta flex flex-col gap-5" : "hidden"}
          >
            <Campo
              etiqueta="Nombre completo"
              name="nombre"
              autoComplete="name"
              required
              maxLength={120}
              value={nombre}
              onChange={(e) => setNombre(e.currentTarget.value)}
              error={campos.nombre}
            />
            <Campo
              etiqueta="Celular"
              name="celular"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              required
              placeholder="Ej. 55 1234 5678"
              value={celular}
              onChange={(e) => setCelular(e.currentTarget.value)}
              ayuda="A 10 dígitos. Solo lo ve la empresa con la que confirmas una entrevista."
              error={campos.celular}
            />
            <p className="text-sm text-ink-muted">
              Tu correo: <span className="text-navy">{valores.correo}</span>
            </p>
          </div>

          <div
            key="mini-1"
            className={mini === 1 ? "entra-pregunta flex flex-col gap-5" : "hidden"}
          >
            <Campo
              etiqueta="Municipio o alcaldía donde vives"
              name="municipio"
              autoComplete="address-level2"
              required
              maxLength={120}
              placeholder="Ej. Metepec"
              value={municipio}
              onChange={(e) => setMunicipio(e.currentTarget.value)}
              ayuda="CDMX y Estado de México, por ahora."
              error={campos.municipio}
            />
            <div className="grid gap-5 sm:grid-cols-[11rem_1fr] sm:gap-4">
              <Campo
                etiqueta="Código postal (opcional)"
                name="codigoPostal"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={5}
                placeholder="Ej. 52140"
                value={codigoPostal}
                onChange={(e) => setCodigoPostal(e.currentTarget.value.replace(/\D/g, ""))}
                error={campos.codigoPostal}
              />
              <Campo
                etiqueta="Colonia (opcional)"
                name="colonia"
                autoComplete="address-level3"
                maxLength={120}
                defaultValue={valores.colonia}
                error={campos.colonia}
              />
            </div>
            <p className="text-sm text-ink-muted">
              Con tu código postal y tu colonia podremos decirte a qué distancia te queda cada
              trabajo. Las empresas no los ven, y nunca te pedimos calle ni número.
            </p>
          </div>

          <div
            key="mini-2"
            className={mini === 2 ? "entra-pregunta flex flex-col gap-5" : "hidden"}
          >
            <input type="hidden" name="sector" value={sector} />
            <TarjetasSector
              name="sector-eleccion"
              valor={sector}
              alCambiar={setSector}
              error={campos.sector}
            />
            <Campo
              etiqueta="Puesto que buscas"
              name="puestoDeseado"
              required
              maxLength={120}
              placeholder={ejemplos.puesto}
              value={puesto}
              onChange={(e) => setPuesto(e.currentTarget.value)}
              error={campos.puestoDeseado}
            />
            <ChipsPuesto
              sector={SECTORES.includes(sector as Sector) ? (sector as Sector) : null}
              valor={puesto}
              alElegir={setPuesto}
            />
          </div>

          {/* Llaves distintas: si React reusara el mismo botón, al cambiar de "button" a "submit"
              en el mismo toque el navegador enviaría el formulario sin que la persona lo pidiera. */}
          {mini < MINI.length - 1 ? (
            <Boton key="seguir" type="button" anchoCompleto onClick={seguir}>
              Seguir
            </Boton>
          ) : (
            <Boton key="guardar" type="submit" anchoCompleto cargando={enviando}>
              Guardar y seguir
            </Boton>
          )}
        </Form>
      </PasoCv>
    </MarcoCandidato>
  );
}
