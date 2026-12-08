import { createContext, useContext } from "react";

/**
 * Nonce de la CSP de esta respuesta. Lo pone entry.server.tsx; root.tsx lo pasa a los scripts.
 * En el navegador vale "": el navegador oculta el atributo y lo lee vacío, así que "" es lo que
 * React espera encontrar al hidratar. Los scripts que se agregan después los autoriza
 * 'strict-dynamic', no el nonce.
 */
export const ContextoNonce = createContext("");

export const useNonce = () => useContext(ContextoNonce);
