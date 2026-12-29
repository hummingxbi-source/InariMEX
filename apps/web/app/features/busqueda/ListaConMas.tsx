import { clasesBoton } from "@inarimex/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useFetcher, useLocation } from "react-router";
import { type ResumenParaTi, TarjetaParaTi } from "../vacantes/ParaTi";
import { direccionDePagina, juntarPaginas, type Pagina } from "./paginas";

// RF-30 · La lista de vacantes con sus páginas (D-181). Al acercarse al final trae las que siguen; el
// botón queda para quien usa teclado o lector de pantalla, y sin JavaScript lleva a la otra página.

const lista = "grid gap-3 xl:grid-cols-2";

/** El hueco de una tarjeta mientras llega. */
function Esqueleto() {
  return (
    <div
      aria-hidden="true"
      className="flex h-40 flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4 motion-safe:animate-pulse"
    >
      <div className="h-5 w-2/3 rounded bg-mist" />
      <div className="h-4 w-1/2 rounded bg-mist" />
      <div className="mt-auto h-4 w-1/3 rounded bg-mist" />
    </div>
  );
}

/** Con `key` según la dirección: al cambiar los filtros empieza de nuevo. */
export function ListaConMas({
  primera,
  guardadas,
}: {
  primera: Pagina<ResumenParaTi>;
  guardadas: ReadonlySet<string>;
}) {
  const fetcher = useFetcher<Pagina<ResumenParaTi>>();
  const { search } = useLocation();
  const [otras, setOtras] = useState<Pagina<ResumenParaTi>[]>([]);
  const llegada = fetcher.data;
  useEffect(() => {
    if (llegada) setOtras((antes) => juntarPaginas(antes, llegada));
  }, [llegada]);

  const siguiente = (otras.at(-1) ?? primera).siguiente;
  const cargando = fetcher.state !== "idle";
  const direccion = siguiente && direccionDePagina(search, siguiente);
  const { load } = fetcher;
  const traer = useCallback(() => {
    if (direccion && !cargando) void load(direccion);
  }, [direccion, cargando, load]);

  const final = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!final.current || typeof IntersectionObserver === "undefined") return;
    const vigia = new IntersectionObserver(([e]) => e?.isIntersecting && traer(), {
      rootMargin: "400px",
    });
    vigia.observe(final.current);
    return () => vigia.disconnect();
  }, [traer]);

  // Si se publicó una mientras tanto, una vacante podría venir en dos páginas.
  const vistas = new Set<string>();
  const vacantes = [primera, ...otras]
    .flatMap((p) => p.vacantes)
    .filter((v) => !vistas.has(v.id) && vistas.add(v.id));
  return (
    <>
      <ul className={lista}>
        {vacantes.map((v) => (
          <li key={v.id}>
            <TarjetaParaTi v={v} guardada={guardadas.has(v.id)} />
          </li>
        ))}
      </ul>
      {cargando && (
        <div className={lista}>
          <Esqueleto />
          <Esqueleto />
          <p className="sr-only" role="status">
            Buscando más vacantes…
          </p>
        </div>
      )}
      {direccion && (
        <div ref={final}>
          <Link
            to={direccion}
            onClick={(e) => {
              e.preventDefault();
              traer();
            }}
            className={clasesBoton("contorno", true)}
          >
            Ver más vacantes
          </Link>
        </div>
      )}
    </>
  );
}
