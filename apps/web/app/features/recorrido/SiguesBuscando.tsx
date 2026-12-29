import { Boton, Tarjeta } from "@inarimex/ui";
import { Form, useNavigation } from "react-router";

/**
 * D-048 · "¿Sigues buscando?", en el Inicio de quien llevaba 60 días sin entrar. Contesta en
 * /candidato/cv/privacidad. Los botones no son el principal: ese es el de la pantalla.
 */
export function SiguesBuscando({ pregunta }: { pregunta: "preguntar" | "oculto" }) {
  const enviando = useNavigation().formAction === "/candidato/cv/privacidad";
  const oculto = pregunta === "oculto";
  return (
    <Tarjeta className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-navy">¿Sigues buscando trabajo?</h2>
        <p className="text-ink-soft">
          {oculto
            ? "Hace tiempo te lo preguntamos y no contestaste, así que las empresas ya no te encuentran. Tu CV y tus postulaciones siguen aquí."
            : "Hace tiempo que no entrabas. Si ya no buscas, las empresas dejan de encontrarte y no se borra nada."}
        </p>
      </div>
      <Form method="post" action="/candidato/cv/privacidad" className="flex flex-wrap gap-2">
        <Boton
          type="submit"
          name="intencion"
          value="sigo_buscando"
          variante="secundario"
          disabled={enviando}
        >
          {oculto ? "Sí, que me encuentren" : "Sí, sigo buscando"}
        </Boton>
        <Boton
          type="submit"
          name="intencion"
          value="ya_no_busco"
          variante="texto"
          disabled={enviando}
        >
          Ya no busco
        </Boton>
      </Form>
    </Tarjeta>
  );
}
