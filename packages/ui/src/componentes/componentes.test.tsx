import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Aviso } from "./Aviso";
import { Boton } from "./Boton";
import { Campo } from "./Campo";
import { Casilla } from "./Casilla";

describe("Boton", () => {
  it("es type=button por defecto para no enviar formularios sin querer", () => {
    expect(renderToStaticMarkup(<Boton>Guardar</Boton>)).toContain('type="button"');
  });

  it("la variante principal es naranja con texto navy", () => {
    const html = renderToStaticMarkup(<Boton>Entrar</Boton>);
    expect(html).toContain("bg-orange");
    expect(html).toContain("text-navy");
  });

  it("mientras carga se bloquea y lo anuncia", () => {
    const html = renderToStaticMarkup(<Boton cargando>Entrar</Boton>);
    expect(html).toContain("disabled");
    expect(html).toContain('aria-busy="true"');
  });

  it("toca 44 px de alto como mínimo", () => {
    expect(renderToStaticMarkup(<Boton>Ok</Boton>)).toContain("min-h-11");
  });
});

describe("Campo", () => {
  it("liga la etiqueta con el campo", () => {
    const html = renderToStaticMarkup(<Campo id="correo" etiqueta="Correo" />);
    expect(html).toContain('for="correo"');
    expect(html).toContain('id="correo"');
  });

  it("marca el error y lo conecta para el lector de pantalla", () => {
    const html = renderToStaticMarkup(
      <Campo id="cel" etiqueta="Celular" error="Te faltan 2 dígitos del celular" />,
    );
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="cel-error"');
    expect(html).toContain('id="cel-error"');
    expect(html).toContain("Te faltan 2 dígitos del celular");
  });

  it("sin error no marca el campo como inválido", () => {
    expect(renderToStaticMarkup(<Campo etiqueta="Nombre" />)).not.toContain("aria-invalid");
  });

  it("la contraseña trae botón para mostrarla", () => {
    const html = renderToStaticMarkup(<Campo etiqueta="Contraseña" type="password" />);
    expect(html).toContain('type="password"');
    expect(html).toContain('aria-label="Mostrar contraseña"');
  });
});

describe("Casilla", () => {
  it("es una casilla con su etiqueta", () => {
    const html = renderToStaticMarkup(<Casilla id="recordar" etiqueta="Recordarme" />);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('for="recordar"');
  });
});

describe("Aviso", () => {
  it("el error se anuncia de inmediato", () => {
    expect(renderToStaticMarkup(<Aviso tono="error">No se pudo</Aviso>)).toContain('role="alert"');
  });

  it("los demás tonos son de estado", () => {
    expect(renderToStaticMarkup(<Aviso>Listo</Aviso>)).toContain('role="status"');
  });
});
