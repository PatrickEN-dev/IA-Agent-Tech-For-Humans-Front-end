/** Barra de proporção. Decorativa: o número está sempre escrito ao lado. */
export function Bar({ share }: { share: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-sm bg-line" aria-hidden="true">
      <div
        className="forced-fill h-full bg-navy-ink"
        style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }}
      />
    </div>
  );
}
