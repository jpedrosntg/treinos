export type DivisionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export const DIVISIONS: readonly DivisionKey[] = ['A', 'B', 'C', 'D', 'E'] as const;

export interface SetPlan {
  p: string; // repetições (ex: "12" ou "10-12")
  w: number; // carga em kg
  r: number; // descanso em segundos
}

export interface Exercise {
  name: string;
  sets: number;
  reps: string;
  weight: number;
  rest: number;
  series: SetPlan[];
  nomeOriginal?: string;
  aq?: boolean; // aquecimento: fica no histórico, fora das análises e IA
  bl?: boolean; // bloqueado manualmente: fora da sequência, histórico e análises
}

export interface CardioPlan {
  enabled: boolean;
  minutes: number;
  label?: string; // ex: "Esteira", "Bike", "Caminhada"
}

export interface DaySchedule {
  type: 'treino' | 'descanso';
  division?: DivisionKey;
  cardio?: CardioPlan;
}

/** 0 = Domingo ... 6 = Sábado */
export type WeekScheduleMap = Record<number, DaySchedule>;

export interface WorkoutPlanSheet {
  id: string;
  name: string;
  divs: DivisionKey[];
  /** Nomes amigáveis opcionais por divisão (ex: A -> "Peito", B -> "Costas", C -> "Perna") */
  divNames?: Partial<Record<DivisionKey, string>>;
  A: Exercise[];
  B: Exercise[];
  C: Exercise[];
  D: Exercise[];
  E: Exercise[];
  weekSchedule: WeekScheduleMap;
  createdAt?: number;
}

export interface SessionExercise extends Exercise {
  plan?: SetPlan[];
  feitas: number;
  tempos: (number | null)[];
  descansos: (number | null)[];
}

export interface WorkoutSession {
  id: string;
  ts?: number;
  tipo: DivisionKey;
  data: string; // dd/mm/aaaa, hh:mm:ss
  dur: number; // duração total em segundos
  ex: SessionExercise[];
  fichaNome?: string;
}

export interface CardioDoneEntry {
  minutes: number;
  label?: string;
  doneAt: number;
}

export interface WorkoutData {
  // Campos raiz espelhados da ficha ativa (100% retrocompatível com Firestore v1)
  divs: DivisionKey[];
  A: Exercise[];
  B: Exercise[];
  C: Exercise[];
  D: Exercise[];
  E: Exercise[];
  hist: WorkoutSession[];
  plano: number[]; // dias da semana planejados (0 = domingo … 6 = sábado)
  excecoes: string[]; // AAAA-MM-DD (horário local)

  // Campos v2 (múltiplas fichas + programação semanal + registro de cardio)
  fichas: WorkoutPlanSheet[];
  fichaAtivaId: string;
  cardioDoneDates?: Record<string, CardioDoneEntry>;
}

export interface DoneSetEntry {
  t: number; // tempo da série em segundos
  d: number | null; // tempo de descanso em segundos
  p: string; // repetições executadas
  w: number; // carga executada em kg
}

export type DoneMap = Record<string, (DoneSetEntry | undefined)[]>;

export type SessionStatus = 'nao' | 'andamento' | 'encerrado';
export type SessionPhase = 'serie' | 'descanso' | 'fim';

export interface SessionPosition {
  i: number;
  j: number;
}

export interface PendingSetConfirmation {
  key: string; // ex: "A0"
  exerciseIndex: number;
  setIndex: number;
  isLast: boolean;
}

export type MuscleGroupKey =
  | 'peito'
  | 'costas'
  | 'ombros'
  | 'trapezio'
  | 'biceps'
  | 'triceps'
  | 'pernas'
  | 'gluteos'
  | 'panturrilha'
  | 'abdomen'
  | 'antebraco';

export interface CatalogExercise {
  id: string;
  nome: string;
  grupo: MuscleGroupKey | string;
  secundarios: (MuscleGroupKey | string)[];
  descricao: string;
  atualizado?: number;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  emailVerified: boolean;
  creationTime?: string;
  lastSignInTime?: string;
}

export interface StudentSummary {
  uid: string;
  nome: string;
  email: string;
  atualizado?: number;
}

export interface AIAnalysisResult {
  resumo: string;
  melhorou?: string[];
  piorou?: string[];
  observacoes?: string[];
}

export type AppTab = 'inicio' | 'treino' | 'hist' | 'analise' | 'catalogo' | 'backup';
export type AppScreen = 'login' | 'admin' | 'cadastro' | 'app';
