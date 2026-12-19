import { Campo, type PropsCampo } from "@inarimex/ui";
import { cursorTrasDigitos, formatoCelular } from "./celular";

/** Campo de celular que separa los números mientras escribes: 55 1234 5678. */
export function CampoCelular({ defaultValue, ...props }: PropsCampo) {
  return (
    <Campo
      type="tel"
      inputMode="tel"
      autoComplete="tel-national"
      placeholder="Ej. 55 1234 5678"
      defaultValue={formatoCelular(String(defaultValue ?? ""))}
      onInput={(e) => {
        const campo = e.currentTarget;
        const antes = campo.value.slice(0, campo.selectionStart ?? campo.value.length);
        const digitos = antes.replace(/\D/g, "").length;
        campo.value = formatoCelular(campo.value);
        const cursor = cursorTrasDigitos(campo.value, digitos);
        campo.setSelectionRange(cursor, cursor);
      }}
      {...props}
    />
  );
}
