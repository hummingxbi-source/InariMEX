import { esquemaIdSucursal, esquemaVacanteNueva, esquemaVacantePuesto } from "@inarimex/esquemas";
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
import { Seleccion } from "../../features/cv/Seleccion";
import { AreaTexto } from "../../features/formularios/AreaTexto";
import { Seccion } from "../../features/formularios/Seccion";
import { useValidacion } from "../../features/formularios/useValidacion";
import { TarjetasSector } from "../../features/primeros-pasos/TarjetasSector";
import { IconoMaletin, IconoRequisitos, IconoSucursales } from "../../features/vacantes/iconos";
import { PasoVacante } from "../../features/vacantes/PasoVacante";
import { TarjetaEnVivo, useTarjetaEnVivo } from "../../features/vacantes/TarjetaEnVivo";
import { EJEMPLOS_VACANTE, rutaPaso } from "../../features/vacantes/textos";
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
        tarjeta: {
          titulo: vacante?.titulo ?? "",
          sueldoMin: vacante?.sueldoMin ?? null,
          sueldoMax: vacante?.sueldoMax ?? null,
          turno: vacante?.turno ?? null,
          municipio: vacante?.municipio ?? empresa.municipio,
        },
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
  const variasSucursales = loaderData.sucursales.length > 1;
  const { campo, errores, formulario } = useValidacion(
    variasSucursales ? esquemaVacanteNueva : esquemaVacantePuesto,
    actionData,
  );
  const vivo = useTarjetaEnVivo(loaderData.tarjeta);
  // Los ejemplos de los campos siguen el sector de la vacante (o el de la empresa, si es nueva).
  const [sector, setSector] = useState(valores.sector);
  const ejemplos = EJEMPLOS_VACANTE[sector];

  return (
    <PasoVacante
      empresa={loaderData.empresa}
      paso="puesto"
      id={loaderData.id}
      completos={loaderData.completos}
      descripcion="Es lo primero que verán los candidatos. Guardamos tu avance en cada paso."
      junto={
        <TarjetaEnVivo empresa={loaderData.empresa} datos={vivo.datos} className="hidden lg:flex" />
      }
    >
      <Form method="post" {...formulario} onInput={vivo.alEscribir} className="flex flex-col gap-6">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <Seccion
          Icono={IconoMaletin}
          titulo="El puesto"
          texto="Un nombre que la gente usaría para buscarlo."
        >
          {variasSucursales && (
            <Seleccion
              etiqueta="¿Para qué sucursal es?"
              name="sucursalId"
              defaultValue=""
              vacio="Elige la sucursal"
              opciones={loaderData.sucursales}
              error={errores.sucursalId}
            />
          )}
          <Campo
            {...campo("titulo")}
            etiqueta="Nombre del puesto"
            placeholder={ejemplos.titulo}
            defaultValue={valores.titulo}
          />
          <div className="grid grid-cols-[1fr_7rem] gap-4">
            <Campo
              {...campo("area")}
              etiqueta="Área (opcional)"
              placeholder={ejemplos.area}
              defaultValue={valores.area}
            />
            <Campo
              {...campo("plazas")}
              etiqueta="Plazas"
              inputMode="numeric"
              defaultValue={valores.plazas}
            />
          </div>
        </Seccion>

        <Seccion suelta Icono={IconoSucursales} titulo="Sector">
          <TarjetasSector valor={sector} alCambiar={setSector} error={errores.sector} />
        </Seccion>

        <Seccion
          Icono={IconoRequisitos}
          titulo="El día a día"
          texto="Qué hará la persona y con quién trabajará."
        >
          <AreaTexto
            {...campo("descripcion")}
            etiqueta="¿Qué hará la persona?"
            ayuda="Mínimo 30 caracteres."
            rows={5}
            maximo={3000}
            placeholder={ejemplos.descripcion}
            defaultValue={valores.descripcion}
          />
        </Seccion>

        <TarjetaEnVivo empresa={loaderData.empresa} datos={vivo.datos} className="lg:hidden" />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Guardar y seguir
        </Boton>
      </Form>
    </PasoVacante>
  );
}
