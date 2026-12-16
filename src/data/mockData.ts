import type {
  AppUser,
  CatalogExercise,
  StudentSummary,
  WeekScheduleMap,
  WorkoutData,
  WorkoutPlanSheet,
} from '../types';
import { syncRootFromActiveSheet } from '../schemas/workout.schema';

export const MOCK_CATALOG: CatalogExercise[] = [
  {
    id: 'cat-1',
    nome: 'Supino reto com barra',
    grupo: 'peito',
    secundarios: ['triceps', 'ombros'],
    descricao:
      'Deite no banco com os pés firmes no chão, escápulas retraídas e peito aberto. Desça a barra de forma controlada até próximo ao meio do peitoral e empurre estendendo os cotovelos sem perder a estabilidade dos ombros.',
  },
  {
    id: 'cat-2',
    nome: 'Supino inclinado com halteres',
    grupo: 'peito',
    secundarios: ['ombros', 'triceps'],
    descricao:
      'Banco entre 30° e 45°. Controle a descida alongando a porção clavicular do peitoral e suba convergindo levemente os halteres.',
  },
  {
    id: 'cat-3',
    nome: 'Elevação lateral com halteres',
    grupo: 'ombros',
    secundarios: ['trapezio'],
    descricao:
      'Cotovelos levemente flexionados, eleve os halteres no plano da escápula até a altura dos ombros, controlando a descida.',
  },
  {
    id: 'cat-4',
    nome: 'Tríceps corda na polia',
    grupo: 'triceps',
    secundarios: ['antebraco'],
    descricao:
      'Mantenha os cotovelos fixos ao lado do tronco e estenda completamente o antebraço abrindo levemente a corda no final.',
  },
  {
    id: 'cat-5',
    nome: 'Puxada frontal aberta',
    grupo: 'costas',
    secundarios: ['biceps', 'antebraco'],
    descricao:
      'Inicie o movimento deprimindo as escápulas e puxando os cotovelos em direção às costelas até a barra se aproximar do peito superior.',
  },
  {
    id: 'cat-6',
    nome: 'Remada curvada pronada',
    grupo: 'costas',
    secundarios: ['trapezio', 'biceps'],
    descricao:
      'Tronco inclinado com coluna neutra e abdômen firme. Puxe a barra em direção ao umbigo contraindo bem as escápulas.',
  },
  {
    id: 'cat-7',
    nome: 'Rosca direta com barra W',
    grupo: 'biceps',
    secundarios: ['antebraco'],
    descricao:
      'Cotovelos estabilizados próximos ao tronco. Flexione sem balançar a lombar e controle a fase excêntrica.',
  },
  {
    id: 'cat-8',
    nome: 'Agachamento livre',
    grupo: 'pernas',
    secundarios: ['gluteos', 'abdomen'],
    descricao:
      'Pés na largura dos ombros, joelhos acompanhando a linha das pontas dos pés. Desça mantendo o tronco estável e suba empurrando o chão.',
  },
  {
    id: 'cat-9',
    nome: 'Leg press 45°',
    grupo: 'pernas',
    secundarios: ['gluteos'],
    descricao:
      'Apoie toda a lombar e quadril no encosto. Desça até o limite da mobilidade sem retirar o quadril do banco.',
  },
  {
    id: 'cat-10',
    nome: 'Elevação pélvica na barra',
    grupo: 'gluteos',
    secundarios: ['pernas'],
    descricao:
      'Apoie as escápulas no banco, empurre o quadril para cima até alinhar tronco e coxas com forte contração glútea no topo.',
  },
  {
    id: 'cat-11',
    nome: 'Panturrilha em pé na máquina',
    grupo: 'panturrilha',
    secundarios: [],
    descricao:
      'Amplitude completa: pause 1 segundo no alongamento inferior e suba até a contração máxima.',
  },
  {
    id: 'cat-12',
    nome: 'Prancha abdominal isométrica',
    grupo: 'abdomen',
    secundarios: ['ombros'],
    descricao:
      'Alinhe cabeça, tronco e quadril mantendo abdômen e glúteos contraídos durante todo o tempo.',
  },
];

function daysAgo(n: number): { ts: number; data: string } {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(18, 30, 0, 0);
  return { ts: d.getTime(), data: d.toLocaleString('pt-BR') };
}

export function createMockWorkoutData(): WorkoutData {
  const d1 = daysAgo(12);
  const d2 = daysAgo(8);
  const d3 = daysAgo(4);
  const d4 = daysAgo(1);
  const todayDow = new Date().getDay();

  // Garante que o dia atual tenha um treino + cardio no preview para demonstração imediata
  const weekScheduleABC: WeekScheduleMap = {
    0: { type: 'descanso', cardio: { enabled: false, minutes: 20, label: 'Caminhada' } },
    1: { type: 'treino', division: 'A', cardio: { enabled: true, minutes: 20, label: 'Esteira inclinada' } },
    2: { type: 'treino', division: 'B', cardio: { enabled: false, minutes: 20, label: 'Cardio' } },
    3: { type: 'descanso', cardio: { enabled: true, minutes: 30, label: 'Caminhada leve' } },
    4: { type: 'treino', division: 'C', cardio: { enabled: false, minutes: 15, label: 'Bike' } },
    5: { type: 'treino', division: 'A', cardio: { enabled: true, minutes: 20, label: 'Bike ergométrica' } },
    6: { type: 'descanso', cardio: { enabled: false, minutes: 20, label: 'Cardio' } },
  };
  if (weekScheduleABC[todayDow]?.type === 'descanso') {
    weekScheduleABC[todayDow] = {
      type: 'treino',
      division: 'A',
      cardio: { enabled: true, minutes: 20, label: 'Esteira inclinada' },
    };
  }

  const fichaABC: WorkoutPlanSheet = {
    id: 'ficha-abc',
    name: 'Minha Ficha',
    divs: ['A', 'B', 'C'],
    divNames: { A: 'Peito', B: 'Costas', C: 'Perna' },
    A: [
      {
        name: 'Supino reto com barra',
        sets: 4,
        reps: '10/10/8/8',
        weight: 50,
        rest: 90,
        series: [
          { p: '10', w: 50, r: 90 },
          { p: '10', w: 50, r: 90 },
          { p: '8', w: 55, r: 90 },
          { p: '8', w: 55, r: 90 },
        ],
      },
      {
        name: 'Supino inclinado com halteres',
        sets: 3,
        reps: '12',
        weight: 22,
        rest: 75,
        series: [
          { p: '12', w: 22, r: 75 },
          { p: '12', w: 22, r: 75 },
          { p: '12', w: 22, r: 75 },
        ],
      },
      {
        name: 'Elevação lateral com halteres',
        sets: 3,
        reps: '15',
        weight: 10,
        rest: 60,
        series: [
          { p: '15', w: 10, r: 60 },
          { p: '15', w: 10, r: 60 },
          { p: '15', w: 10, r: 60 },
        ],
      },
      {
        name: 'Tríceps corda na polia',
        sets: 3,
        reps: '12',
        weight: 25,
        rest: 60,
        series: [
          { p: '12', w: 25, r: 60 },
          { p: '12', w: 25, r: 60 },
          { p: '12', w: 25, r: 60 },
        ],
      },
    ],
    B: [
      {
        name: 'Puxada frontal aberta',
        sets: 4,
        reps: '10',
        weight: 55,
        rest: 75,
        series: [
          { p: '10', w: 55, r: 75 },
          { p: '10', w: 55, r: 75 },
          { p: '10', w: 60, r: 75 },
          { p: '10', w: 60, r: 75 },
        ],
      },
      {
        name: 'Remada curvada pronada',
        sets: 3,
        reps: '10',
        weight: 50,
        rest: 90,
        series: [
          { p: '10', w: 50, r: 90 },
          { p: '10', w: 50, r: 90 },
          { p: '10', w: 50, r: 90 },
        ],
      },
      {
        name: 'Rosca direta com barra W',
        sets: 3,
        reps: '12',
        weight: 24,
        rest: 60,
        series: [
          { p: '12', w: 24, r: 60 },
          { p: '12', w: 24, r: 60 },
          { p: '12', w: 24, r: 60 },
        ],
      },
    ],
    C: [
      {
        name: 'Agachamento livre',
        sets: 4,
        reps: '8',
        weight: 70,
        rest: 120,
        series: [
          { p: '8', w: 70, r: 120 },
          { p: '8', w: 70, r: 120 },
          { p: '8', w: 75, r: 120 },
          { p: '8', w: 75, r: 120 },
        ],
      },
      {
        name: 'Leg press 45°',
        sets: 3,
        reps: '12',
        weight: 160,
        rest: 90,
        series: [
          { p: '12', w: 160, r: 90 },
          { p: '12', w: 160, r: 90 },
          { p: '12', w: 160, r: 90 },
        ],
      },
      {
        name: 'Elevação pélvica na barra',
        sets: 3,
        reps: '10',
        weight: 80,
        rest: 90,
        series: [
          { p: '10', w: 80, r: 90 },
          { p: '10', w: 80, r: 90 },
          { p: '10', w: 80, r: 90 },
        ],
      },
      {
        name: 'Panturrilha em pé na máquina',
        sets: 4,
        reps: '15',
        weight: 60,
        rest: 45,
        series: [
          { p: '15', w: 60, r: 45 },
          { p: '15', w: 60, r: 45 },
          { p: '15', w: 60, r: 45 },
          { p: '15', w: 60, r: 45 },
        ],
      },
    ],
    D: [],
    E: [],
    weekSchedule: weekScheduleABC,
    createdAt: Date.now() - 86400000 * 30,
  };

  const fichaAB: WorkoutPlanSheet = {
    id: 'ficha-ab-forca',
    name: 'Upper / Lower AB (Viagem)',
    divs: ['A', 'B'],
    A: [
      {
        name: 'Supino reto com barra',
        sets: 4,
        reps: '8',
        weight: 55,
        rest: 120,
        series: [
          { p: '8', w: 55, r: 120 },
          { p: '8', w: 55, r: 120 },
          { p: '8', w: 55, r: 120 },
          { p: '8', w: 55, r: 120 },
        ],
      },
      {
        name: 'Remada curvada pronada',
        sets: 4,
        reps: '8',
        weight: 55,
        rest: 120,
        series: [
          { p: '8', w: 55, r: 120 },
          { p: '8', w: 55, r: 120 },
          { p: '8', w: 55, r: 120 },
          { p: '8', w: 55, r: 120 },
        ],
      },
    ],
    B: [
      {
        name: 'Agachamento livre',
        sets: 4,
        reps: '8',
        weight: 75,
        rest: 120,
        series: [
          { p: '8', w: 75, r: 120 },
          { p: '8', w: 75, r: 120 },
          { p: '8', w: 75, r: 120 },
          { p: '8', w: 75, r: 120 },
        ],
      },
      {
        name: 'Elevação pélvica na barra',
        sets: 3,
        reps: '10',
        weight: 85,
        rest: 90,
        series: [
          { p: '10', w: 85, r: 90 },
          { p: '10', w: 85, r: 90 },
          { p: '10', w: 85, r: 90 },
        ],
      },
    ],
    C: [],
    D: [],
    E: [],
    weekSchedule: {
      0: { type: 'descanso', cardio: { enabled: false, minutes: 20, label: 'Cardio' } },
      1: { type: 'treino', division: 'A', cardio: { enabled: true, minutes: 25, label: 'Esteira' } },
      2: { type: 'treino', division: 'B', cardio: { enabled: false, minutes: 20, label: 'Cardio' } },
      3: { type: 'descanso', cardio: { enabled: true, minutes: 35, label: 'Corrida leve' } },
      4: { type: 'treino', division: 'A', cardio: { enabled: false, minutes: 20, label: 'Cardio' } },
      5: { type: 'treino', division: 'B', cardio: { enabled: true, minutes: 20, label: 'Bike' } },
      6: { type: 'descanso', cardio: { enabled: false, minutes: 20, label: 'Cardio' } },
    },
    createdAt: Date.now() - 86400000 * 10,
  };

  return syncRootFromActiveSheet({
    divs: [],
    A: [],
    B: [],
    C: [],
    D: [],
    E: [],
    plano: [],
    excecoes: [],
    fichas: [fichaABC, fichaAB],
    fichaAtivaId: fichaABC.id,
    cardioDoneDates: {},
    hist: [
      {
        id: 'mock-s1',
        ts: d1.ts,
        tipo: 'A',
        data: d1.data,
        dur: 2940,
        fichaNome: fichaABC.name,
        ex: [
          {
            name: 'Supino reto com barra',
            sets: 4,
            reps: '10',
            weight: 45,
            rest: 90,
            series: [
              { p: '10', w: 45, r: 90 },
              { p: '10', w: 45, r: 90 },
              { p: '8', w: 50, r: 90 },
              { p: '8', w: 50, r: 90 },
            ],
            feitas: 4,
            tempos: [38, 41, 43, 45],
            descansos: [92, 95, 98, null],
          },
          {
            name: 'Supino inclinado com halteres',
            sets: 3,
            reps: '12',
            weight: 20,
            rest: 75,
            series: [
              { p: '12', w: 20, r: 75 },
              { p: '12', w: 20, r: 75 },
              { p: '10', w: 20, r: 75 },
            ],
            feitas: 3,
            tempos: [40, 42, 44],
            descansos: [78, 80, null],
          },
          {
            name: 'Elevação lateral com halteres',
            sets: 3,
            reps: '15',
            weight: 8,
            rest: 60,
            series: [
              { p: '15', w: 8, r: 60 },
              { p: '15', w: 8, r: 60 },
              { p: '14', w: 8, r: 60 },
            ],
            feitas: 3,
            tempos: [35, 36, 39],
            descansos: [60, 62, null],
          },
          {
            name: 'Tríceps corda na polia',
            sets: 3,
            reps: '12',
            weight: 22.5,
            rest: 60,
            series: [
              { p: '12', w: 22.5, r: 60 },
              { p: '12', w: 22.5, r: 60 },
              { p: '12', w: 22.5, r: 60 },
            ],
            feitas: 3,
            tempos: [32, 34, 35],
            descansos: [58, 60, null],
          },
        ],
      },
      {
        id: 'mock-s2',
        ts: d2.ts,
        tipo: 'A',
        data: d2.data,
        dur: 3020,
        fichaNome: fichaABC.name,
        ex: [
          {
            name: 'Supino reto com barra',
            sets: 4,
            reps: '10/10/8/8',
            weight: 47.5,
            rest: 90,
            series: [
              { p: '10', w: 47.5, r: 90 },
              { p: '10', w: 47.5, r: 90 },
              { p: '8', w: 52.5, r: 90 },
              { p: '8', w: 52.5, r: 90 },
            ],
            feitas: 4,
            tempos: [37, 40, 42, 44],
            descansos: [88, 90, 91, null],
          },
          {
            name: 'Supino inclinado com halteres',
            sets: 3,
            reps: '12',
            weight: 22,
            rest: 75,
            series: [
              { p: '12', w: 22, r: 75 },
              { p: '11', w: 22, r: 75 },
              { p: '11', w: 22, r: 75 },
            ],
            feitas: 3,
            tempos: [41, 42, 43],
            descansos: [75, 76, null],
          },
          {
            name: 'Elevação lateral com halteres',
            sets: 3,
            reps: '15',
            weight: 9,
            rest: 60,
            series: [
              { p: '15', w: 9, r: 60 },
              { p: '15', w: 9, r: 60 },
              { p: '15', w: 9, r: 60 },
            ],
            feitas: 3,
            tempos: [34, 35, 38],
            descansos: [59, 61, null],
          },
          {
            name: 'Tríceps corda na polia',
            sets: 3,
            reps: '12',
            weight: 25,
            rest: 60,
            series: [
              { p: '12', w: 25, r: 60 },
              { p: '12', w: 25, r: 60 },
              { p: '11', w: 25, r: 60 },
            ],
            feitas: 3,
            tempos: [31, 33, 36],
            descansos: [60, 62, null],
          },
        ],
      },
      {
        id: 'mock-s3',
        ts: d3.ts,
        tipo: 'A',
        data: d3.data,
        dur: 2890,
        fichaNome: fichaABC.name,
        ex: [
          {
            name: 'Supino reto com barra',
            sets: 4,
            reps: '10/10/8/8',
            weight: 50,
            rest: 90,
            series: [
              { p: '10', w: 50, r: 90 },
              { p: '10', w: 50, r: 90 },
              { p: '8', w: 55, r: 90 },
              { p: '8', w: 55, r: 90 },
            ],
            feitas: 4,
            tempos: [36, 39, 41, 43],
            descansos: [86, 89, 90, null],
          },
          {
            name: 'Supino inclinado com halteres',
            sets: 3,
            reps: '12',
            weight: 22,
            rest: 75,
            series: [
              { p: '12', w: 22, r: 75 },
              { p: '12', w: 22, r: 75 },
              { p: '12', w: 22, r: 75 },
            ],
            feitas: 3,
            tempos: [39, 41, 42],
            descansos: [74, 75, null],
          },
          {
            name: 'Elevação lateral com halteres',
            sets: 3,
            reps: '15',
            weight: 10,
            rest: 60,
            series: [
              { p: '15', w: 10, r: 60 },
              { p: '15', w: 10, r: 60 },
              { p: '15', w: 10, r: 60 },
            ],
            feitas: 3,
            tempos: [34, 36, 37],
            descansos: [58, 60, null],
          },
          {
            name: 'Tríceps corda na polia',
            sets: 3,
            reps: '12',
            weight: 25,
            rest: 60,
            series: [
              { p: '12', w: 25, r: 60 },
              { p: '12', w: 25, r: 60 },
              { p: '12', w: 25, r: 60 },
            ],
            feitas: 3,
            tempos: [30, 32, 34],
            descansos: [57, 59, null],
          },
        ],
      },
      {
        id: 'mock-s4',
        ts: d4.ts,
        tipo: 'B',
        data: d4.data,
        dur: 2610,
        fichaNome: fichaABC.name,
        ex: [
          {
            name: 'Puxada frontal aberta',
            sets: 4,
            reps: '10',
            weight: 55,
            rest: 75,
            series: [
              { p: '10', w: 55, r: 75 },
              { p: '10', w: 55, r: 75 },
              { p: '10', w: 60, r: 75 },
              { p: '10', w: 60, r: 75 },
            ],
            feitas: 4,
            tempos: [36, 38, 40, 41],
            descansos: [75, 74, 76, null],
          },
          {
            name: 'Remada curvada pronada',
            sets: 3,
            reps: '10',
            weight: 50,
            rest: 90,
            series: [
              { p: '10', w: 50, r: 90 },
              { p: '10', w: 50, r: 90 },
              { p: '10', w: 50, r: 90 },
            ],
            feitas: 3,
            tempos: [38, 40, 42],
            descansos: [88, 90, null],
          },
          {
            name: 'Rosca direta com barra W',
            sets: 3,
            reps: '12',
            weight: 24,
            rest: 60,
            series: [
              { p: '12', w: 24, r: 60 },
              { p: '12', w: 24, r: 60 },
              { p: '12', w: 24, r: 60 },
            ],
            feitas: 3,
            tempos: [32, 34, 35],
            descansos: [60, 58, null],
          },
        ],
      },
    ],
  });
}

export const MOCK_STUDENTS: StudentSummary[] = [
  { uid: 'demo-admin', nome: 'João Pedro (Demo Admin)', email: 'admin@preview.local' },
  { uid: 'demo-aluno-1', nome: 'Ana Clara Silva (Demo)', email: 'ana.silva@preview.local' },
  { uid: 'demo-aluno-2', nome: 'Lucas Mendes (Demo)', email: 'lucas.mendes@preview.local' },
];

export function createMockUser(asAdmin: boolean): AppUser {
  return {
    uid: asAdmin ? 'demo-admin' : 'demo-aluno-1',
    email: asAdmin ? 'admin@preview.local' : 'ana.silva@preview.local',
    displayName: asAdmin ? 'João Pedro (Demo Admin)' : 'Ana Clara Silva (Demo)',
    photoURL: null,
    emailVerified: true,
    creationTime: new Date(Date.now() - 86400000 * 45).toISOString(),
    lastSignInTime: new Date().toISOString(),
  };
}
