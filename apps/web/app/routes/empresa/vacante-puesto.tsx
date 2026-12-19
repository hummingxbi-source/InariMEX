import { esquemaIdSucursal, esquemaVacantePuesto, SECTORES } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import {
  pasosCompletos,
  servicioDeVacantes,
  servicioDeVerificacion,
} from "../../../server/dominios/empresa";
import {
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { Chips, Seleccion } from "../../features/cv/Seleccion";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { PasoVacante } from "../../features/vacantes/PasoVacante";
import { EJEMPLOS_VACANTE, NOMBRE_SECTOR, rutaPaso } from "../../features/vacantes/textos";
import type { Route } from "./+types/vacante-puesto";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeVacante,
} from "./acceso.server";

// RF-20, paso 1 · Puesto. Sirve para /empresa/vacantes/nueva (crea el borrador) y para
// /empresa/vacantes/:id/puesto (lo edita). La empresa sale de la sesión; el id de la URL se
// verifica contra ella en el servicio y en RLS.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Puesto · Publicar vacante · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  const nueva = params.id === undefined;
  try {
    const vacante = nueva
      ? null
      : await servicioDeVacantes(acceso.sesion, env).obtener(
          acceso.usuario.id,
          idDeVacante(params),
        );
    return data(
      {
        id: vacante?.id ?? null,
        empresa: empresa.nombreComercial,
        // Solo se pregunta al crearla y si atiende varias: un borrador ya tiene la suya.
        sucursales: nueva
          ? (await servicioDeVerificacion(acceso.sesion, env).misSucursales(acceso.usuario.id)).map(
              (s) => ({ valor: s.id, texto: s.nombreCorto ?? empresa.nombreComercial }),
            )
          : [],
        completos: vacante ? pasosCompletos(vacante) : {},
        valores: {
          titulo: vacante?.titulo ?? "",
          sector: vacante?.sector ?? empresa.sector,
          area: vacante?.area ?? "",
          plazas: String(vacante?.plazas ?? 1),
          descripcion: vacante?.descripcion ?? "",
        },
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const formulario = datosDeFormulario(await request.formData());
    const datos = validar(esquemaVacantePuesto, formulario);
    const servicio = servicioDeVacantes(acceso.sesion, env);
    let id: string;
    if (params.id === undefined) {
      // Que la sucursal sea suya lo revisa RLS.
      let sucursalId: string | undefined;
      if ("sucursalId" in formulario) {
        const elegida = esquemaIdSucursal.safeParse(formulario.sucursalId);
        if (!elegida.success) throw new EntradaInvalida({ sucursalId: "Elige la sucursal" });
        sucursalId = elegida.data;
      }
      id = await servicio.crear(acceso.usuario.id, datos, sucursalId);
    } else {
      id = idDeVacante(params);
      await servicio.guardarPuesto(acceso.usuario.id, id, datos);
    }
    return redirect(rutaPaso(id, "condiciones"), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function VacantePuesto({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores } = loaderData;
  const campos = actionData?.campos ?? {};
  const [descripcion, setDescripcion] = useState(valores.descripcion);
  // Los ejemplos de los campos siguen el sector de la vacante (o el de la empresa, si es nueva).
  const ejemplos = EJEMPLOS_VACANTE[valores.sector];

  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <PasoVacante
        paso="puesto"
        id={loaderData.id}
        completos={loaderData.completos}
        descripcion="Lo primero que verán los candidatos. Se guarda como borrador en cada paso."
      >
        <Form method="post" noValidate className="flex flex-col gap-6">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

          {loaderData.sucursales.length > 1 && (
            <Seleccion
              etiqueta="¿Para qué sucursal es?"
              name="sucursalId"
              defaultValue=""
              vacio="Elige la sucursal"
              opciones={loaderData.sucursales}
              error={campos.sucursalId}
            />
          )}
          <Campo
            etiqueta="Nombre del puesto"
            name="titulo"
            placeholder={ejemplos.titulo}
            defaultValue={valores.titulo}
            error={campos.titulo}
          />
          <Chips
            leyenda="Sector"
            nombre="sector"
            tipo="radio"
            opciones={SECTORES.map((s) => ({ valor: s, texto: NOMBRE_SECTOR[s] }))}
            marcadas={[valores.sector]}
            error={campos.sector}
          />
          <div className="grid grid-cols-[1fr_6rem] gap-4">
            <Campo
              etiqueta="Área (opcional)"
              name="area"
              placeholder={ejemplos.area}
              defaultValue={valores.area}
              error={campos.area}
            />
            <Campo
              etiqueta="Plazas"
              name="plazas"
              inputMode="numeric"
              defaultValue={valores.plazas}
              error={campos.plazas}
            />
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink-soft">¿Qué hará la persona?</span>
            <textarea
              name="descripcion"
              rows={6}
              maxLength={3000}
              value={descripcion}
              onChange={(e) => setDescripcion(e.currentTarget.value)}
              placeholder={ejemplos.descripcion}
              aria-describedby="descripcion-ayuda"
              aria-invalid={campos.descripcion ? true : undefined}
              className="rounded-campo border border-mist bg-paper-2 px-4 py-3 text-base text-navy placeholder:text-sky-600 placeholder:italic focus:border-navy focus:outline-none focus:ring-3 focus:ring-sky-200"
            />
            <span id="descripcion-ayuda" className="flex justify-between text-sm text-ink-muted">
              <span>Actividades del día a día y con quién trabajará. Mínimo 30 caracteres.</span>
              <span className="tabular-nums">{descripcion.length}/3000</span>
            </span>
            {campos.descripcion && (
              <span className="text-sm font-semibold text-orange-texto">{campos.descripcion}</span>
            )}
          </label>

          <Boton type="submit" anchoCompleto cargando={enviando}>
            Guardar y seguir
          </Boton>
        </Form>
      </PasoVacante>
    </MarcoEmpresa>
  );
}
