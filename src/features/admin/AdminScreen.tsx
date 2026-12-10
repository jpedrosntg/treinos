import { useMemo, useState } from 'react';
import { ChevronRight, Star, Users } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { AppShell } from '../../components/layout/AppShell';
import { SearchInput } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';

export function AdminScreen() {
  const user = useAuthStore((s) => s.user);
  const students = useAuthStore((s) => s.students);
  const openStudent = useAuthStore((s) => s.openStudent);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => `${s.nome} ${s.email}`.toLowerCase().includes(q));
  }, [students, query]);

  return (
    <AppShell headerTitle="Painel do Administrador">
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-[#9ca3af]">
              Escolha qual aluno deseja visualizar ou editar ({students.length} cadastrado(s)).
            </p>
          </div>
          <div className="w-full sm:max-w-xs">
            <SearchInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome ou e-mail"
            />
          </div>
        </div>

        {filtered.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((student) => {
              const isMe = student.uid === user?.uid;
              return (
                <Card
                  key={student.uid}
                  interactive
                  highlighted={isMe}
                  onClick={() => void openStudent(student.uid)}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {isMe ? <Star className="h-4 w-4 shrink-0 text-amber-400 fill-amber-400" /> : null}
                      <span className="truncate font-semibold text-[#f3f4f6]">
                        {student.nome || 'Sem nome'}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-[#9ca3af]">
                      {student.email || student.uid}
                    </p>
                    {isMe ? (
                      <div className="mt-2">
                        <Badge variant="warning">Meu treino</Badge>
                      </div>
                    ) : null}
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[#6b7280]" />
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="Nenhum aluno encontrado"
            description="Tente buscar por outro nome ou e-mail."
          />
        )}
      </div>
    </AppShell>
  );
}
