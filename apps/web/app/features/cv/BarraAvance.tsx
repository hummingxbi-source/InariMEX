/**
 * Barra de avance del CV (RF-10): "75% de tu perfil".
 * Es un <progress> nativo: el ancho sale del atributo `value`, sin estilos en línea, que la CSP
 * de la app bloquea (style-src 'self').
 */
export function BarraAvance({ porcentaje }: { porcentaje: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <progress
        value={porcentaje}
        max={100}
        aria-label="Avance de tu perfil"
        className="h-2 w-full appearance-none overflow-hidden rounded-full bg-sky-100 [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-orange [&::-webkit-progress-bar]:bg-sky-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-orange"
      >
        {porcentaje}%
      </progress>
      <p className="text-sm text-ink-muted tabular-nums">{porcentaje}% de tu perfil</p>
    </div>
  );
}
