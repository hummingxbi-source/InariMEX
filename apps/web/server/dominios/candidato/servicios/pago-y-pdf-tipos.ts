// Lo que A le pide a los servicios de pagos y de PDF de C (D-186).

export type Pagos = {
  /**
   * Abre el cobro y da la página donde la persona paga. `compraId` es nuestra referencia: con ella
   * regresa el aviso de la pasarela. Si esa compra ya tiene un cobro abierto (por ejemplo, un código
   * para pagar en tienda), da el mismo.
   */
  crearCheckout(cobro: {
    compraId: string;
    concepto: string;
    montoCentavos: number;
    /** A dónde regresa al terminar, dentro de la app. */
    regreso: string;
  }): Promise<{ url: string }>;
};

export type GeneradorPdf = {
  /** `html` es un documento completo, con sus estilos dentro. Cada hoja es una A4 sin márgenes. */
  generar(documento: { html: string; titulo: string; autor: string }): Promise<Uint8Array>;
};
