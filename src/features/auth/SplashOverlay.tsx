import { useEffect, useState } from 'react';
import { useAuthStore } from '../../stores/useAuthStore';
import { DinoMarkWhite } from '../../components/ui/DinoBrand';

/**
 * Tela de carregamento DINOLIFT (Splash azul sólido #2980FF).
 * Quando a sessão inicial é resolvida, executa animação move-in para cima
 * revelando a tela escura de Login/Cadastro ou a Home por baixo.
 */
export function SplashOverlay() {
  const authReady = useAuthStore((s) => s.authReady);
  const [minElapsed, setMinElapsed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [mounted, setMounted] = useState(true);

  useEffect(() => {
    const id = window.setTimeout(() => setMinElapsed(true), 650);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (authReady && minElapsed && !exiting) {
      setExiting(true);
    }
  }, [authReady, minElapsed, exiting]);

  // Segurança caso prefers-reduced-motion ou animação não dispare onAnimationEnd
  useEffect(() => {
    if (!exiting) return;
    const id = window.setTimeout(() => setMounted(false), 520);
    return () => window.clearTimeout(id);
  }, [exiting]);

  if (!mounted) return null;

  return (
    <div
      aria-label="Carregando DINOLIFT"
      onAnimationEnd={() => {
        if (exiting) setMounted(false);
      }}
      className={`fixed inset-0 z-[80] flex items-center justify-center bg-brand-600 will-change-transform ${
        exiting ? 'animate-splash-move-up pointer-events-none' : ''
      }`}
    >
      <DinoMarkWhite className="animate-splash-mark h-28 w-auto sm:h-32" />
    </div>
  );
}
