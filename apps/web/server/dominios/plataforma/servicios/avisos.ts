import { resumirAviso } from "@inarimex/correos";
import type { RepositorioAvisos } from "../repositorios/avisos";

export type AvisoEnApp = {
  id: string;
  titulo: string;
  /** Lo que escribió una persona, por ejemplo el motivo de una corrección. */
  nota: string | null;
  ruta: string;
  cuando: string;
  nuevo: boolean;
};

const LIMITE = 50;

export function crearServicioAvisos(repo: RepositorioAvisos, ahora = () => new Date()) {
  return {
    /** Los últimos, y hasta dónde marcar como leídos al verlos. */
    async lista(): Promise<{ avisos: AvisoEnApp[]; hasta: string | null }> {
      const guardados = await repo.ultimos(LIMITE);
      const avisos = guardados.flatMap((g) => {
        const resumen = resumirAviso(g.tipo, g.datos);
        if (!resumen) {
          console.error("aviso_sin_texto", g.tipo);
          return [];
        }
        return {
          id: g.id,
          ...resumen,
          cuando: enPalabras(g.creado_en, ahora()),
          nuevo: g.leido_en === null,
        };
      });
      const sinLeer = guardados.some((g) => g.leido_en === null);
      return { avisos, hasta: sinLeer ? (guardados[0]?.creado_en ?? null) : null };
    },
    sinLeer: () => repo.sinLeer(),
    marcarLeidos: (hasta: string) => repo.marcarLeidos(hasta),
  };
}

const DIA_MS = 24 * 60 * 60 * 1000;
const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" });
const fecha = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City",
  day: "numeric",
  month: "long",
});

/** Se arma en el servidor, con el día del centro de México. */
function enPalabras(iso: string, ahora: Date): string {
  const cuando = new Date(iso);
  if (dia.format(cuando) === dia.format(ahora)) return "Hoy";
  if (dia.format(cuando) === dia.format(new Date(ahora.getTime() - DIA_MS))) return "Ayer";
  return fecha.format(cuando);
}
