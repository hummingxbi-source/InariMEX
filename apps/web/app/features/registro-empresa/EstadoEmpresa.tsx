import type { EstadoVerificacion } from "@inarimex/esquemas";
import { clasesBoton, Tarjeta } from "@inarimex/ui";
import { Link } from "react-router";

const TEXTOS: Record<
  Exclude<EstadoVerificacion, "verificada">,
  { titulo: string; texto: string; boton: string | null }
> = {
  sin_datos: {
    titulo: "Verifica tu empresa para publicar",
    texto:
      "Necesitas tu RFC, tu constancia y el domicilio. Así los candidatos saben que eres una empresa real.",
    boton: "Verificar mi empresa",
  },
  en_revision: {
    titulo: "Estamos revisando tu empresa",
    texto: "Tarda hasta 1 día hábil. Mientras, deja lista tu vacante.",
    boton: null,
  },
  correccion_pedida: {
    titulo: "Corrige un dato de tu empresa",
    texto: "Lo demás que escribiste sigue guardado.",
    boton: "Ver qué corregir",
  },
  rechazada: {
    titulo: "No pudimos verificar tu empresa",
    texto: "Revisa el motivo y cuándo puedes volver a solicitar.",
    boton: "Ver el motivo",
  },
};

/** En qué va la verificación, arriba de "Mis vacantes". Verificada no muestra nada. */
export function EstadoEmpresa({
  estado,
  esDueno,
}: {
  estado: EstadoVerificacion;
  esDueno: boolean;
}) {
  if (estado === "verificada") return null;
  const { titulo, texto, boton } = TEXTOS[estado];
  return (
    <Tarjeta className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-navy">{titulo}</h2>
        <p className="text-ink-soft">
          {esDueno || !boton ? texto : "Lo resuelve quien administra la cuenta de tu empresa."}
        </p>
      </div>
      {esDueno && boton && (
        <Link to="/empresa/verificacion" className={clasesBoton("principal", true)}>
          {boton}
        </Link>
      )}
    </Tarjeta>
  );
}
