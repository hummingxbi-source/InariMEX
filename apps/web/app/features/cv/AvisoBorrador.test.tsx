import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AvisoBorrador } from "./AvisoBorrador";

const ver = (borrador: Partial<Parameters<typeof AvisoBorrador>[0]["borrador"]>) =>
  renderToStaticMarkup(
    <AvisoBorrador
      clave="ana:datos"
      borrador={{ sinConexion: null, recuperado: false, descartar: () => {}, ...borrador }}
    />,
  );

describe("el aviso del borrador", () => {
  it("sin nada que decir, solo manda la clave", () => {
    expect(ver({})).toBe('<input type="hidden" name="borrador" value="ana:datos"/>');
  });

  it("dice que no se guardó y si se manda solo", () => {
    const solo = ver({ sinConexion: { clave: "ana:datos", seMandaSolo: true } });
    expect(solo).toContain("Todavía no se guarda");
    expect(solo).toContain("se manda solo cuando vuelva");
    const aMano = ver({ sinConexion: { clave: "ana:datos", seMandaSolo: false } });
    expect(aMano).toContain("Inténtalo otra vez");
    expect(aMano).not.toContain("se manda solo");
  });

  it("al recuperar lo escrito, deja descartarlo", () => {
    const html = ver({ recuperado: true });
    expect(html).toContain("Recuperé lo que escribiste");
    expect(html).toContain("Descartar");
  });
});
