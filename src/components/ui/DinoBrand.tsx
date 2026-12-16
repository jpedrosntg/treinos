/**
 * Componente oficial da marca DINOLIFT.
 * Usa BASE_URL do Vite para funcionar tanto em localhost (/) quanto no GitHub Pages (/treinos/).
 */
export function DinoLogo({ className = 'h-24 w-auto' }: { className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}brand/dinolift-logo.png`}
      alt="DINOLIFT"
      className={`select-none object-contain ${className}`}
      draggable={false}
    />
  );
}

export function DinoMarkWhite({ className = 'h-16 w-auto' }: { className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}brand/dinolift-mark-white.png`}
      alt="DINOLIFT"
      className={`select-none object-contain ${className}`}
      draggable={false}
    />
  );
}
