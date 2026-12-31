/** O símbolo da marca, na cor do texto em volta. Sempre solto: sem quadrado, contorno ou animação. */
export function BrandSymbol({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 97.26 98" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M0 98V40.09A40.09 40.09 0 0 1 80.18 40.09V40.09H59.39V40.09A19.3 19.3 0 0 0 20.79 40.09V98Z" />
      <path d="M28.21 55.3A19.3 19.3 0 0 0 57.91 47.52H80.18L97.26 98H28.21Z" />
    </svg>
  );
}
