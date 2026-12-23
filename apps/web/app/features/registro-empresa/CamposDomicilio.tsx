import { Campo } from "@inarimex/ui";
import type { FocusEvent } from "react";
import type { useValidacion } from "../formularios/useValidacion";
import type { Busqueda } from "./MapaUbicacion";

/**
 * Domicilio de una sucursal. Lo comparten "Dónde contratas" (una sucursal) y la pantalla de cada
 * sucursal. Primero el código postal: es lo que todos saben de memoria y lo que dice si la sucursal
 * está en Ciudad de México o Estado de México.
 *
 * Al salir de un campo con todo lo necesario escrito, avisa (`alTerminar`) para que el mapa busque
 * el domicilio una sola vez (D-074).
 */
export function CamposDomicilio({
  valores,
  campo,
  alTerminar,
}: {
  valores: { domicilio: string; municipio: string; cp: string };
  campo: ReturnType<typeof useValidacion>["campo"];
  alTerminar?: (busqueda: Busqueda) => void;
}) {
  function alSalir(e: FocusEvent<HTMLInputElement>) {
    const formulario = e.currentTarget.form;
    if (!formulario || !alTerminar) return;
    const leer = (nombre: string) => String(new FormData(formulario).get(nombre) ?? "").trim();
    const busqueda = { domicilio: leer("domicilio"), municipio: leer("municipio"), cp: leer("cp") };
    if (
      /^[0-9]{5}$/.test(busqueda.cp) &&
      busqueda.domicilio.length >= 5 &&
      busqueda.municipio.length >= 2
    ) {
      alTerminar(busqueda);
    }
  }

  // La validación escucha en el formulario (useValidacion); aquí solo se avisa al mapa.
  const conSalida = <T extends object>(props: T) => ({ ...props, onBlur: alSalir });

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[11rem_1fr]">
        <Campo
          etiqueta="Código postal"
          {...conSalida(campo("cp"))}
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          placeholder="Ej. 52140"
          defaultValue={valores.cp}
        />
        <Campo
          etiqueta="Municipio o alcaldía"
          {...conSalida(campo("municipio"))}
          autoComplete="address-level2"
          placeholder="Ej. Metepec"
          defaultValue={valores.municipio}
        />
      </div>
      <Campo
        etiqueta="Calle, número y colonia"
        {...conSalida(campo("domicilio"))}
        autoComplete="street-address"
        placeholder="Ej. Av. Juárez 120, Centro"
        defaultValue={valores.domicilio}
      />
    </>
  );
}
