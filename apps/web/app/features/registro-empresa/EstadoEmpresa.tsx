import type { EstadoVerificacion } from "@inarimex/esquemas";
import { clasesBoton, IconoAlerta, type PropsIcono } from "@inarimex/ui";
import type { ComponentType } from "react";
import { Link } from "react-router";
import { TarjetaPendiente, type TonoPendiente } from "../panel-empresa/TarjetaPendiente";
import { IconoDocumento, IconoReloj } from "../vacantes/iconos";

const TEXTOS: Record<
  Exclude<EstadoVerificacion, "verificada">,
  {
    titulo: string;
    texto: string;
    boton: string | null;
    Icono: ComponentType<PropsIcono>;
    tono: TonoPendiente;
  }
> = {
  sin_datos: {
    titulo: "Verifica tu empresa para publicar",
    texto:
      "Necesitas tu RFC, tu constancia y el domicilio. Así los candidatos saben que eres una empresa real.",
    boton: "Verificar mi empresa",
    Icono: IconoDocumento,
    tono: "atencion",
  },
  en_revision: {
    titulo: "Estamos revisando tu empresa",
    texto: "Tarda hasta 1 día hábil. Mientras, deja lista tu vacante.",
    boton: null,
    Icono: IconoReloj,
    tono: "espera",
  },
  correccion_pedida: {
    titulo: "Corrige un dato de tu empresa",
    texto: "Lo demás que escribiste sigue guardado.",
    boton: "Ver qué corregir",
    Icono: IconoAlerta,
    tono: "atencion",
  },
  rechazada: {
    titulo: "No pudimos verificar tu empresa",
    texto: "Revisa el motivo y cuándo puedes volver a solicitar.",
    boton: "Ver el motivo",
    Icono: IconoAlerta,
    tono: "alto",
  },
};

/** En qué va la verificación, en el Inicio. Verificada no muestra nada. */
export function EstadoEmpresa({
  estado,
  esDueno,
}: {
  estado: EstadoVerificacion;
  esDueno: boolean;
}) {
  if (estado === "verificada") return null;
  const { titulo, texto, boton, Icono, tono } = TEXTOS[estado];
  return (
    <TarjetaPendiente
      Icono={Icono}
      tono={tono}
      titulo={titulo}
      accion={
        esDueno &&
        boton && (
          <Link to="/empresa/verificacion" className={clasesBoton("principal")}>
            {boton}
          </Link>
        )
      }
    >
      {esDueno || !boton ? texto : "Lo resuelve quien administra la cuenta de tu empresa."}
    </TarjetaPendiente>
  );
}
