import { useState } from 'react';
import { AlertTriangle, Crown, Sparkles, User } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { Button } from '../../components/ui/Button';
import { Stack } from '../../components/ui/Stack';
import { DinoLogo } from '../../components/ui/DinoBrand';

function GoogleColorIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.07.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.25 14.27a7.2 7.2 0 0 1 0-4.54V6.64H1.25a12 12 0 0 0 0 10.72l4-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.64l4 3.09C6.2 6.88 8.86 4.76 12 4.76z"
      />
    </svg>
  );
}

/**
 * Tela de Login / Cadastro DINOLIFT — autenticação exclusivamente via Google.
 * Botão primário "Entrar" e botão secundário "Começar com o Google" acionam o Google Auth.
 */
export function LoginScreen() {
  const authLoading = useAuthStore((s) => s.authLoading);
  const authError = useAuthStore((s) => s.authError);
  const loginGoogle = useAuthStore((s) => s.loginGoogle);
  const enterDemoMode = useAuthStore((s) => s.enterDemoMode);

  const [activeIntent, setActiveIntent] = useState<'login' | 'signup' | null>(null);
  const isDev = import.meta.env.DEV;

  const handleGoogleAuth = async (intent: 'login' | 'signup') => {
    setActiveIntent(intent);
    try {
      await loginGoogle(intent);
    } finally {
      setActiveIntent(null);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 py-10">
      <div className="flex w-full max-w-sm flex-col items-center gap-8 text-center">
        {/* Marca DINOLIFT (3 garras azuis + wordmark branco) */}
        <DinoLogo className="h-32 w-auto" />

        {/* Ações principais — ambas via Google Auth (44px de altura, texto 16px, pill) */}
        <Stack gap="sm" className="w-full">
          <Button
            variant="primary"
            size="md"
            fullWidth
            loading={authLoading && activeIntent === 'login'}
            disabled={authLoading}
            onClick={() => void handleGoogleAuth('login')}
          >
            Entrar
          </Button>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            loading={authLoading && activeIntent === 'signup'}
            disabled={authLoading}
            onClick={() => void handleGoogleAuth('signup')}
          >
            <GoogleColorIcon />
            Começar com o Google
          </Button>
        </Stack>

        {/* Rodapé legal */}
        <p className="max-w-xs text-xs leading-relaxed text-text-secondary">
          Protegido por Google Firebase &amp; reCAPTCHA Enterprise. Aplicam-se a{' '}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-text-primary underline underline-offset-2 hover:text-brand-500"
          >
            Política de Privacidade
          </a>{' '}
          e os{' '}
          <a
            href="https://policies.google.com/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-text-primary underline underline-offset-2 hover:text-brand-500"
          >
            Termos de Serviço
          </a>{' '}
          do Google.
        </p>

        {authError ? (
          <div className="w-full rounded-2xl border border-[#78350f] bg-[#2a2112] p-4 text-left text-xs leading-relaxed text-text-primary">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#fcd34d]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Aviso de conexão
            </div>
            <p>{authError}</p>
          </div>
        ) : null}

        {/* Atalho exclusivo de desenvolvimento local (não entra em produção) */}
        {isDev ? (
          <div className="mt-4 w-full border-t border-border-subtle pt-4">
            <div className="mb-2 flex items-center justify-center gap-1.5 text-xs font-medium text-text-muted">
              <Sparkles className="h-3.5 w-3.5 text-brand-500" />
              Modo Preview Local (DEV)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="surface" size="sm" onClick={() => enterDemoMode(false)}>
                <User className="h-4 w-4" />
                Aluno
              </Button>
              <Button variant="surface" size="sm" onClick={() => enterDemoMode(true)}>
                <Crown className="h-4 w-4 text-warning" />
                Admin
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
