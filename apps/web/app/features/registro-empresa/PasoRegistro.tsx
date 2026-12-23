import type { ReactNode } from "react";
import { MarcoRegistro, type NumeroEtapa } from "./MarcoRegistro";

/**
 * Los pasos del alta de empresa (RF-110) y la etapa a la que pertenece cada uno (D-073). El porqué
 * es lo que el panel de noche explica mientras se contesta: por qué se pide y quién lo ve.
 */
const PASOS = {
  sucursales: {
    etapa: 1,
    porQue:
      "Si contratas para varias, cada vacante sale de su sucursal y los candidatos saben a dónde van.",
  },
  empresa: { etapa: 1, porQue: "Es lo primero que ven los candidatos en tus vacantes." },
  domicilio: {
    etapa: 2,
    porQue:
      "Los candidatos ven qué tan lejos les queda. Ahí también serán las entrevistas, así que no puede ser una casa particular.",
  },
  fiscales: {
    etapa: 3,
    porQue:
      "Con tu RFC confirmamos que tu empresa existe. Solo lo ven InariMex y quien administra tu cuenta.",
  },
  contacto: {
    etapa: 3,
    porQue:
      "Solo te escribimos si hay que aclarar algo de tu revisión. Los candidatos no ven tu celular.",
  },
  identificacion: {
    etapa: 3,
    porQue:
      "Te registraste con un correo personal: con tu INE confirmamos que trabajas ahí. La borramos al terminar la revisión.",
  },
  revisar: {
    etapa: 4,
    porQue: "Revisamos tu empresa en 1 día hábil. Mientras, puedes preparar tu primera vacante.",
  },
} as const satisfies Record<string, { etapa: NumeroEtapa; porQue: string }>;

export type ClavePasoRegistro = keyof typeof PASOS;

/** Una pantalla del registro: la pregunta es el título y el porqué va en la noche. */
export function PasoRegistro({
  paso,
  pregunta,
  ayuda,
  porQue,
  regresar,
  seguirDespues,
  ancho,
  children,
}: {
  paso: ClavePasoRegistro;
  pregunta: ReactNode;
  ayuda?: ReactNode;
  /** Cambia el porqué del paso cuando la pantalla tiene un caso propio. */
  porQue?: ReactNode;
  regresar?: string | { a: string; texto: string } | undefined;
  /** Ya existe la empresa: puede ir al panel y seguir después. */
  seguirDespues?: boolean;
  /** Por omisión, el domicilio (mapa) y el resumen final usan el ancho de la pantalla grande. */
  ancho?: "normal" | "amplio";
  children: ReactNode;
}) {
  const { etapa, porQue: delPaso } = PASOS[paso];
  return (
    <MarcoRegistro
      etapa={etapa}
      pregunta={pregunta}
      ayuda={ayuda}
      porQue={porQue ?? delPaso}
      regresar={regresar}
      seguirDespues={seguirDespues ?? paso !== "sucursales"}
      ancho={ancho ?? (paso === "domicilio" || paso === "revisar" ? "amplio" : "normal")}
    >
      {children}
    </MarcoRegistro>
  );
}
