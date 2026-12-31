/** Barra de proporção. Decorativa: o número está sempre escrito ao lado. */
export function Bar({ share }: { share: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-track" aria-hidden="true">
      <div
        className="forced-fill h-full rounded-full bg-ink"
        style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }}
      />
    </div>
  );
}
