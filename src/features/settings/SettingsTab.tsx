import { useRef, useState } from 'react';
import {
  Crown,
  Download,
  FileText,
  LogOut,
  Save,
  Scale,
  Sun,
  Upload,
  User,
} from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useUIStore } from '../../stores/useUIStore';
import {
  getWakeLockPreference,
  isWakeLockSupported,
  setWakeLockPreference,
  syncWakeLock,
} from '../../services/wakeLock.service';
import { exportJsonData, parseBackupFileText, todayIsoDate } from '../../services/backup.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Stack } from '../../components/ui/Stack';
import { LicensesModal } from './LicensesModal';

/**
 * Aba Ajustes enxuta (sem duplicação de agenda, que vive unificada na Home/Fichas).
 */
export function SettingsTab() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const isDemoMode = useAuthStore((s) => s.isDemoMode);
  const targetUid = useAuthStore((s) => s.targetUid);
  const targetInfo = useAuthStore((s) => s.targetInfo);
  const logout = useAuthStore((s) => s.logout);

  const data = useWorkoutStore((s) => s.data);
  const importBackup = useWorkoutStore((s) => s.importBackup);
  const sessionStatus = useSessionStore((s) => s.status);
  const resetSession = useSessionStore((s) => s.resetSession);
  const ui = useUIStore();

  const [wakeEnabled, setWakeEnabled] = useState(() => getWakeLockPreference());
  const [licensesOpen, setLicensesOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const wakeSupported = isWakeLockSupported();

  const handleToggleWake = (checked: boolean) => {
    setWakeEnabled(checked);
    setWakeLockPreference(checked);
    void syncWakeLock(sessionStatus === 'andamento');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    if (sessionStatus === 'andamento') {
      ui.toast('Encerre o treino em andamento antes de importar um backup.', 'warning');
      return;
    }

    try {
      const text = await file.text();
      const { data: parsed, historyCount } = parseBackupFileText(text);
      const ok = await ui.confirm({
        title: 'Importar backup?',
        description: `Substituir os dados atuais pelo backup?\n• ${historyCount} sessão(ões) no histórico\n(Suas exceções serão preservadas se o backup não contiver.)`,
        confirmLabel: 'Restaurar backup',
        variant: 'warning',
      });
      if (!ok) return;
      resetSession();
      importBackup(parsed);
      ui.toast('Backup importado com sucesso.', 'success');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Arquivo inválido';
      ui.toast(`Não foi possível importar: ${msg}`, 'error');
    }
  };

  const formatDate = (iso?: string) => (iso ? new Date(iso).toLocaleString('pt-BR') : '—');
  const initial = (user?.displayName?.[0] || '?').toUpperCase();

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
      {/* Coluna 1: Perfil + Tela ligada */}
      <Stack gap="md">
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f5f7fa] text-xl font-bold text-[#0a0d14]">
              {user?.photoURL && !imgError ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                initial
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-base font-bold text-[#f5f7fa]">
                {user?.displayName || '—'}
              </div>
              <div className="truncate text-xs text-[#9ca7ba]">{user?.email || ''}</div>
            </div>
          </div>

          <div className="divide-y divide-[#222b3d] border-t border-[#222b3d] text-xs">
            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[#9ca7ba]">Tipo de conta</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#f5f7fa]">
                {isAdmin ? <Crown className="h-3.5 w-3.5 text-[#f59e0b]" /> : null}
                {isAdmin ? 'Administrador' : 'Aluno'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[#9ca7ba]">Login via</span>
              <span className="font-medium text-[#f5f7fa]">
                {isDemoMode ? 'Modo Preview Local' : 'Google'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[#9ca7ba]">E-mail verificado</span>
              <span className="font-medium text-[#f5f7fa]">
                {user?.emailVerified ? 'Sim' : 'Não'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[#9ca7ba]">Conta criada em</span>
              <span className="font-medium text-[#f5f7fa] tabular-nums">
                {formatDate(user?.creationTime)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[#9ca7ba]">Último acesso</span>
              <span className="font-medium text-[#f5f7fa] tabular-nums">
                {formatDate(user?.lastSignInTime)}
              </span>
            </div>
            {user && targetUid && targetUid !== user.uid ? (
              <div className="flex items-center justify-between gap-2 py-2.5">
                <span className="text-[#9ca7ba]">Editando treino de</span>
                <span className="font-semibold text-[#fcd34d]">
                  {targetInfo.email || targetUid}
                </span>
              </div>
            ) : null}
          </div>
        </Card>

        <Card className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2 text-base font-bold text-[#f5f7fa]">
            <Sun className="h-5 w-5 text-[#60a5fa]" />
            Tela ligada
          </div>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#34415a] bg-[#0a0d14] px-3.5 py-3 text-sm text-[#f5f7fa]">
            <input
              type="checkbox"
              checked={wakeEnabled}
              disabled={!wakeSupported}
              onChange={(e) => handleToggleWake(e.target.checked)}
              className="h-4 w-4 rounded accent-[#2563eb]"
            />
            <span>Manter a tela ligada durante o treino</span>
          </label>
          <p className="text-xs text-[#9ca7ba]">
            {wakeSupported
              ? 'A tela não apaga enquanto um treino estiver em andamento. Vale apenas para este aparelho.'
              : 'Este navegador não suporta manter a tela ligada automaticamente.'}
          </p>
        </Card>
      </Stack>

      {/* Coluna 2: Backup + Licenças + Conta */}
      <Stack gap="md">
        <Card className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2 text-base font-bold text-[#f5f7fa]">
            <Save className="h-5 w-5 text-[#60a5fa]" />
            Backup dos seus dados
          </div>
          <p className="text-xs text-[#9ca7ba]">
            Você tem controle total sobre seus dados: exporte em JSON quando quiser ou restaure um backup anterior.
          </p>
          <Stack gap="xs">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => void exportJsonData(data, `treinos-${todayIsoDate()}.json`)}
            >
              <Download className="h-4 w-4" />
              Exportar tudo (fichas + histórico)
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() =>
                void exportJsonData({ hist: data.hist }, `historico-${todayIsoDate()}.json`)
              }
            >
              <Download className="h-4 w-4" />
              Exportar só o histórico
            </Button>
            <Button variant="secondary" fullWidth onClick={() => importInputRef.current?.click()}>
              <Upload className="h-4 w-4" />
              Importar backup
            </Button>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                void handleImportFile(file);
              }}
            />
          </Stack>
        </Card>

        <Card className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2 text-base font-bold text-[#f5f7fa]">
            <Scale className="h-5 w-5 text-[#60a5fa]" />
            Licenças e créditos
          </div>
          <p className="text-xs text-[#9ca7ba]">
            Avisos de licença das bibliotecas e recursos utilizados pelo aplicativo.
          </p>
          <Button variant="secondary" fullWidth onClick={() => setLicensesOpen(true)}>
            <FileText className="h-4 w-4" />
            Ver licenças
          </Button>
        </Card>

        <Card className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2 text-base font-bold text-[#f5f7fa]">
            <User className="h-5 w-5 text-[#60a5fa]" />
            Conta
          </div>
          <Button variant="danger" fullWidth onClick={() => void logout()}>
            <LogOut className="h-4 w-4" />
            Sair da conta
          </Button>
        </Card>
      </Stack>

      <LicensesModal open={licensesOpen} onClose={() => setLicensesOpen(false)} />
    </div>
  );
}
