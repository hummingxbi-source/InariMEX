import { describe, expect, it } from "vitest";
import { direccionDePagina, juntarPaginas, type Pagina } from "./paginas";

const pagina = (cursor: string | null, ...vacantes: string[]): Pagina<string> => ({
  pagina: cursor,
  vacantes,
  siguiente: null,
});

describe("páginas de vacantes (D-181)", () => {
  it("agrega la que llega al final", () => {
    expect(juntarPaginas([pagina("a", "1")], pagina("b", "2"))).toEqual([
      pagina("a", "1"),
      pagina("b", "2"),
    ]);
  });

  it("si vuelve a llegar la misma, no se repite: queda la nueva", () => {
    expect(juntarPaginas([pagina("a", "1"), pagina("b", "2")], pagina("b", "3"))).toEqual([
      pagina("a", "1"),
      pagina("b", "3"),
    ]);
  });

  it("la primera no cuenta: esa ya está en la pantalla", () => {
    expect(juntarPaginas([], pagina(null, "1"))).toEqual([]);
  });

  it("la dirección conserva los filtros y cambia solo la página", () => {
    expect(direccionDePagina("?q=cocina&turno=mixto&despues=vieja", "85_x")).toBe(
      "/candidato/vacantes?q=cocina&turno=mixto&despues=85_x",
    );
  });
});
