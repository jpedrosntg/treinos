import { AlertTriangle, Crown, Dumbbell, Loader2, LogIn, Sparkles, User } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export function LoginScreen() {
  const authLoading = useAuthStore((s) => s.authLoading);
  const authReady = useAuthStore((s) => s.authReady);
  const authError = useAuthStore((s) => s.authError);
  const loginGoogle = useAuthStore((s) => s.loginGoogle);
  const enterDemoMode = useAuthStore((s) => s.enterDemoMode);

  const isDev = import.meta.env.DEV;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#0a0d14] px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2563eb] text-[#f5f7fa]">
          <Dumbbell className="h-9 w-9" />
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#f3f4f6]">Meus Treinos</h1>
          <p className="mt-1.5 text-sm text-[#9ca3af]">
            {!authReady && authLoading
              ? 'Conectando com sua conta...'
              : 'Entre para acessar seus treinos, histórico e evolução.'}
          </p>
        </div>

        <Card className="space-y-4 p-6 text-left">
          {!authReady && authLoading ? (
            <div className="flex items-center justify-center gap-2.5 py-4 text-sm text-[#9ca3af]">
              <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
              <span>Verificando sessão...</span>
            </div>
          ) : (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              loading={authLoading}
              onClick={() => void loginGoogle()}
            >
              <LogIn className="h-5 w-5" />
              Entrar com Google
            </Button>
          )}

          {authError ? (
            <div className="rounded-xl border border-[#78350f] bg-[#2a2112] p-3.5 text-xs leading-relaxed text-[#f5f7fa]">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#fcd34d]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Aviso de conexão
              </div>
              <p>{authError}</p>
            </div>
          ) : null}

          {isDev ? (
            <div className="border-t border-[#222b3d] pt-4">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#60a5fa]">
                <Sparkles className="h-3.5 w-3.5" />
                Modo Preview Local (somente desenvolvimento)
              </div>
              <p className="mb-3 text-xs leading-relaxed text-[#9ca7ba]">
                Explore e teste todas as telas offline com dados fictícios, sem depender do App Check e sem alterar o Firebase real.
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button variant="secondary" size="sm" onClick={() => enterDemoMode(false)}>
                  <User className="h-4 w-4" />
                  Preview Aluno
                </Button>
                <Button variant="warning" size="sm" onClick={() => enterDemoMode(true)}>
                  <Crown className="h-4 w-4" />
                  Preview Admin
                </Button>
              </div>
            </div>
          ) : null}
        </Card>

        <p className="text-[11px] leading-relaxed text-[#6b7280]">
          Protegido por Google Firebase &amp; reCAPTCHA Enterprise. Aplicam-se a{' '}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#9ca3af] underline hover:text-white"
          >
            Política de Privacidade
          </a>{' '}
          e os{' '}
          <a
            href="https://policies.google.com/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#9ca3af] underline hover:text-white"
          >
            Termos de Serviço
          </a>{' '}
          do Google.
        </p>
      </div>
    </div>
  );
}
