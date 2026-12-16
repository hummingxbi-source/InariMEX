import { Aviso, Boton, Tarjeta, unir } from "@inarimex/ui";
import { type ReactNode, useEffect, useState } from "react";
import { GuiaIphone } from "./GuiaIphone";
import {
  alCambiar,
  descartada,
  descartar,
  type FormaDeInstalar,
  formaDeInstalar,
  instalar,
  marcarAgregada,
  yaAgregada,
} from "./instalar";
import { Zorro } from "./Zorro";

function Paso({ numero, children }: { numero: number; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange font-semibold text-navy-900">
        {numero}
      </span>
      <span className="flex flex-wrap items-center gap-1">{children}</span>
    </li>
  );
}

/** En iPhone no hay botón de instalar: al aceptar, se abre la guía con capturas. */
function GuiaConBoton({ alTerminar }: { alTerminar: () => void }) {
  const [abierta, setAbierta] = useState(false);
  if (abierta) return <GuiaIphone alTerminar={alTerminar} />;
  return (
    <Boton variante="secundario" onClick={() => setAbierta(true)}>
      Ver cómo instalarla
    </Boton>
  );
}

/** Lo que hay que hacer para instalar, según el dispositivo. */
function ComoInstalar({
  forma,
  alAgregar,
  plegada,
}: {
  forma: FormaDeInstalar;
  alAgregar: () => void;
  /** En el Inicio, los pasos salen solo si los pide: ahí lo principal son las vacantes. */
  plegada: boolean;
}) {
  const [abierta, setAbierta] = useState(!plegada);
  if (forma === "boton") {
    return (
      <Boton variante="secundario" onClick={() => void instalar()}>
        Instalar InariMex
      </Boton>
    );
  }
  if (forma === "iphone") return <GuiaConBoton alTerminar={alAgregar} />;
  if (!abierta) {
    return (
      <Boton variante="contorno" onClick={() => setAbierta(true)}>
        Ver cómo instalarla
      </Boton>
    );
  }
  return (
    <ol className="flex flex-col gap-3 rounded-campo bg-sky-100 p-4 text-navy">
      <Paso numero={1}>
        Toca el menú <strong>⋮</strong> de tu navegador
      </Paso>
      <Paso numero={2}>
        Elige <strong>Instalar app</strong> o <strong>Agregar a pantalla principal</strong>
      </Paso>
    </ol>
  );
}

/**
 * Invitación a instalar InariMex (RF-91).
 * - modo "logro" (pantalla de CV listo): tarjeta grande; "Ahora no" la cierra y dice dónde
 *   encontrarla después.
 * - modo "siempre" (al final del Inicio): sigue disponible aunque antes haya dicho "Ahora no".
 * En Android con Chrome, botón propio; en iPhone y otros navegadores de Android, los pasos.
 * Si ya está instalada, no se muestra.
 */
export function InvitacionInstalar({ modo = "logro" }: { modo?: "logro" | "siempre" }) {
  const [forma, setForma] = useState<FormaDeInstalar>("ninguna");
  const [estado, setEstado] = useState<"oculta" | "visible" | "pospuesta" | "agregada">("oculta");

  useEffect(() => {
    const revisar = () => setForma(formaDeInstalar());
    revisar();
    setEstado(yaAgregada() || (modo === "logro" && descartada()) ? "oculta" : "visible");
    return alCambiar(revisar);
  }, [modo]);

  if (forma === "ninguna" || forma === "instalada" || estado === "oculta") return null;

  if (estado === "agregada") {
    return (
      <Aviso tono="exito">
        ¡Listo! Desde ahora abre InariMex con su ícono en tu pantalla de inicio.
      </Aviso>
    );
  }

  if (estado === "pospuesta") {
    return (
      <Aviso tono="info">
        Listo. Cuando quieras, la instalas desde tu <strong>Inicio</strong>, hasta abajo.
      </Aviso>
    );
  }

  return (
    <Tarjeta className={unir("flex flex-col gap-4", modo === "siempre" && "p-4 sm:p-4")}>
      <div className="flex items-start gap-3">
        <Zorro className={modo === "siempre" ? "w-10 shrink-0" : "w-12 shrink-0"} />
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-navy">
            {modo === "siempre" ? "Instala InariMex en tu celular" : "Tenla en tu celular"}
          </h2>
          <p className="text-ink-soft">
            {modo === "siempre"
              ? "Como una app, sin tienda y sin ocupar espacio."
              : "Instala InariMex como una app, sin tienda y sin ocupar espacio. Te avisamos de vacantes nuevas y ves tus postulaciones en un toque."}
          </p>
        </div>
      </div>

      <ComoInstalar
        forma={forma}
        plegada={modo === "siempre"}
        alAgregar={() => {
          marcarAgregada();
          setEstado("agregada");
        }}
      />

      {modo === "logro" && (
        <Boton
          variante="texto"
          className="self-start px-0"
          onClick={() => {
            descartar();
            setEstado("pospuesta");
          }}
        >
          Ahora no
        </Boton>
      )}
    </Tarjeta>
  );
}
