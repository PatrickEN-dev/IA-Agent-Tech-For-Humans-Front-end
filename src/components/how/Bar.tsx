/** Barra de proporção. Decorativa: o número está sempre escrito ao lado. */
export function Bar({ share, muted }: { share: number; muted?: boolean }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-sm bg-line" aria-hidden="true">
      <div
        className={muted ? "h-full bg-line-control" : "h-full bg-navy-ink"}
        style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }}
      />
    </div>
  );
}
