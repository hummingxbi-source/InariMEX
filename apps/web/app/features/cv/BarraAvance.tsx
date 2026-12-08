/** Barra de avance del CV (RF-10): "75% de tu perfil". */
export function BarraAvance({ porcentaje }: { porcentaje: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="progressbar"
        aria-valuenow={porcentaje}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Avance de tu perfil"
        className="h-2 overflow-hidden rounded-full bg-sky-100"
      >
        <div
          className="h-full rounded-full bg-orange transition-[width]"
          style={{ width: `${porcentaje}%` }}
        />
      </div>
      <p className="text-sm text-ink-muted tabular-nums">{porcentaje}% de tu perfil</p>
    </div>
  );
}
