import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  setPersistence,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  orderBy,
  writeBatch,
} from 'firebase/firestore';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
import type { AIAnalysisResult, AppUser, CatalogExercise, StudentSummary, WorkoutData, WorkoutSession } from '../types';
import { normalizeWorkoutData } from '../schemas/workout.schema';
import { novoId } from '../utils/format';

// Configuração pública do Firebase Web (lê de VITE_* com fallback para o projeto atual)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBExeZ9Vf2vwM2z_uWzNYZGOlZ34Befiig',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'treinos-teste.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'treinos-teste',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'treinos-teste.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '846488130737',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:846488130737:web:36e06bff4eb998475a3e90',
};

const RECAPTCHA_KEY =
  import.meta.env.VITE_RECAPTCHA_SITE_KEY || '6LflcPctAAAAAHgYzAFnVC-lTLc5h42zmfpRGC4O';

const COLECAO = 'treinos_teste';
const CAT = 'exercicios';
const SESS = 'sessoes';
const PENDING_KEY = 'treinos_pend';
const LEGACY_KEY = 'treinos_v1';

const app = initializeApp(firebaseConfig);

// App Check: debug token somente em ambiente DEV (nunca em produção)
if (import.meta.env.DEV) {
  const dbg = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN;
  (self as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN =
    dbg && dbg !== 'false' ? (dbg === 'true' ? true : dbg) : true;
}

try {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_KEY),
    isTokenAutoRefreshEnabled: true,
  });
} catch (err) {
  console.warn('App Check init:', err);
}

export const auth = getAuth(app);
setPersistence(auth, indexedDBLocalPersistence).catch(() =>
  setPersistence(auth, browserLocalPersistence).catch(() => {})
);

export const db = getFirestore(app);
const ai = getAI(app, { backend: new GoogleAIBackend() });
const aiModel = getGenerativeModel(ai, {
  model: 'gemini-2.5-flash',
  generationConfig: { responseMimeType: 'application/json' },
});

export function mapFirebaseUser(u: User): AppUser {
  return {
    uid: u.uid,
    email: u.email || '',
    displayName: u.displayName || 'Sem nome',
    photoURL: u.photoURL || null,
    emailVerified: u.emailVerified,
    creationTime: u.metadata?.creationTime,
    lastSignInTime: u.metadata?.lastSignInTime,
  };
}

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(intent: 'login' | 'signup' = 'login'): Promise<boolean> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: intent === 'signup' ? 'select_account' : 'select_account',
  });
  try {
    await signInWithPopup(auth, provider);
    return true;
  } catch (e: unknown) {
    const code = (e as { code?: string })?.code;
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      return true;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return false;
    }
    throw e;
  }
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export async function checkIsAdmin(email: string): Promise<boolean> {
  if (!email) return false;
  const snap = await getDoc(doc(db, 'admins', email));
  return snap.exists();
}

// ===== Fila local de sessões pendentes =====
interface PendingSessionItem {
  uid: string;
  s: WorkoutSession;
}

export function getPendingQueue(): PendingSessionItem[] {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingSessionItem[]) : [];
  } catch {
    return [];
  }
}

function setPendingQueue(items: PendingSessionItem[]): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(items));
  } catch {
    // storage cheio/bloqueado
  }
}

function removeFromQueue(uid: string, id: string): void {
  setPendingQueue(getPendingQueue().filter((x) => !(x.uid === uid && x.s.id === id)));
}

export async function persistSessionBackup(uid: string, session: WorkoutSession): Promise<boolean> {
  if (!uid || !session?.id) return false;
  removeFromQueue(uid, session.id);
  setPendingQueue([...getPendingQueue(), { uid, s: session }]);
  try {
    await setDoc(doc(db, COLECAO, uid, SESS, session.id), {
      dados: JSON.stringify(session),
      ts: session.ts || 0,
      tipo: session.tipo || '',
    });
    removeFromQueue(uid, session.id);
    return true;
  } catch (e) {
    console.warn('Sessão backup:', e);
    return false;
  }
}

export async function resendPendingSessions(): Promise<void> {
  const queue = getPendingQueue();
  for (const item of queue) {
    await persistSessionBackup(item.uid, item.s);
  }
}

export async function deleteSessionBackup(uid: string, sessionId: string): Promise<void> {
  if (!uid || !sessionId) return;
  removeFromQueue(uid, sessionId);
  await deleteDoc(doc(db, COLECAO, uid, SESS, sessionId));
}

function mergeHistory(
  hist: WorkoutSession[] | undefined,
  sub: WorkoutSession[]
): { hist: WorkoutSession[]; missingInCloud: WorkoutSession[]; changed: boolean } {
  const list: WorkoutSession[] = Array.isArray(hist) ? hist.map((x) => ({ ...x })) : [];
  let changed = false;

  list.forEach((s) => {
    if (!s.id) {
      s.id = novoId();
      changed = true;
    }
  });

  const ids = new Set(list.map((s) => s.id));
  const subIds = new Set(sub.map((s) => s.id));
  const missingInCloud = list.filter((s) => !subIds.has(s.id));

  sub.forEach((s) => {
    if (s.id && !ids.has(s.id)) {
      list.push(s);
      ids.add(s.id);
      changed = true;
    }
  });

  if (changed) {
    list.sort((a, b) => (a.ts || 0) - (b.ts || 0));
  }

  return { hist: list, missingInCloud, changed };
}

export interface LoadedUserWorkout {
  exists: boolean;
  data: WorkoutData;
  info: { email: string; nome: string };
  mergedChanged: boolean;
  updatedAt?: number;
}

export async function loadUserWorkout(uid: string): Promise<LoadedUserWorkout> {
  const snap = await getDoc(doc(db, COLECAO, uid));
  const rawDoc = snap.exists() ? snap.data() : null;

  let sub: WorkoutSession[] = [];
  let subOk = true;
  try {
    const sSnap = await getDocs(collection(db, COLECAO, uid, SESS));
    sub = sSnap.docs
      .map((x) => {
        try {
          return JSON.parse(x.data().dados) as WorkoutSession;
        } catch {
          return null;
        }
      })
      .filter((s): s is WorkoutSession => Boolean(s && s.id));
  } catch (e) {
    subOk = false;
    console.warn('Subcoleção sessoes:', e);
  }

  if (!rawDoc && !sub.length) {
    return {
      exists: false,
      data: normalizeWorkoutData(null),
      info: { email: '', nome: '' },
      mergedChanged: false,
    };
  }

  const parsed = rawDoc ? (JSON.parse(rawDoc.dados || '{}') as Record<string, unknown>) : {};
  if (!parsed.A && !parsed.divs) parsed.divs = [];
  const merged = mergeHistory(parsed.hist as WorkoutSession[] | undefined, sub);
  parsed.hist = merged.hist;

  if (subOk && merged.missingInCloud.length) {
    merged.missingInCloud.forEach((s) => {
      void persistSessionBackup(uid, s);
    });
  }

  try {
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // ignore
  }

  return {
    exists: true,
    data: normalizeWorkoutData(parsed),
    info: {
      email: String(rawDoc?.email || ''),
      nome: String(rawDoc?.nome || ''),
    },
    mergedChanged: merged.changed,
    updatedAt: typeof rawDoc?.atualizado === 'number' ? rawDoc.atualizado : undefined,
  };
}

export async function saveUserWorkout(
  uid: string,
  info: { email: string; nome: string },
  data: WorkoutData
): Promise<number> {
  const now = Date.now();
  await setDoc(doc(db, COLECAO, uid), {
    email: info.email || '',
    nome: info.nome || '',
    dados: JSON.stringify(data),
    atualizado: now,
  });
  return now;
}

export async function listStudents(currentUid: string): Promise<StudentSummary[]> {
  const snap = await getDocs(collection(db, COLECAO));
  const students: StudentSummary[] = snap.docs.map((d) => {
    const val = d.data();
    return {
      uid: d.id,
      nome: String(val.nome || ''),
      email: String(val.email || ''),
      atualizado: typeof val.atualizado === 'number' ? val.atualizado : undefined,
    };
  });
  students.sort(
    (a, b) =>
      Number(b.uid === currentUid) - Number(a.uid === currentUid) ||
      (a.nome || '').localeCompare(b.nome || '')
  );
  return students;
}

// ===== Catálogo =====
export async function fetchCatalog(): Promise<CatalogExercise[]> {
  const snap = await getDocs(query(collection(db, CAT), orderBy('nome')));
  return snap.docs.map((d) => {
    const val = d.data();
    return {
      id: d.id,
      nome: String(val.nome || ''),
      grupo: String(val.grupo || 'peito'),
      secundarios: Array.isArray(val.secundarios) ? val.secundarios.map(String) : [],
      descricao: String(val.descricao || ''),
      atualizado: typeof val.atualizado === 'number' ? val.atualizado : undefined,
    };
  });
}

export async function saveCatalogExercise(
  ex: Omit<CatalogExercise, 'id' | 'atualizado'>,
  id: string | null = null
): Promise<string> {
  const ref = id ? doc(db, CAT, id) : doc(collection(db, CAT));
  await setDoc(ref, { ...ex, atualizado: Date.now() });
  return ref.id;
}

export async function deleteCatalogExercise(id: string): Promise<void> {
  await deleteDoc(doc(db, CAT, id));
}

export async function batchImportCatalog(
  items: { id: string | null; ex: Omit<CatalogExercise, 'id' | 'atualizado'> }[]
): Promise<void> {
  for (let i = 0; i < items.length; i += 400) {
    const batch = writeBatch(db);
    const now = Date.now();
    items.slice(i, i + 400).forEach(({ id, ex }) => {
      const ref = id ? doc(db, CAT, id) : doc(collection(db, CAT));
      batch.set(ref, { ...ex, atualizado: now });
    });
    await batch.commit();
  }
}

// ===== IA Gemini (somente admin) =====
export async function runAIAnalysis(analysisPayload: unknown): Promise<AIAnalysisResult> {
  const prompt = `Você é um personal trainer analisando a evolução de um aluno de musculação.
Use EXCLUSIVAMENTE os dados abaixo. Cada exercício compara a primeira ("ini") e a última ("fim") sessão salva.
"reps" é a média de repetições executadas (em sessões antigas, a meta cadastrada); "peso" é a carga máxima executada; "series" são as séries concluídas; "volume" = Σ peso×reps das séries concluídas;
"tSerie" e "tDesc" são médias em segundos; "dur" é a duração do treino em segundos.
Não invente números, causas ou conclusões. Se algo não puder ser concluído com esses dados, diga isso.
Em cada item, cite o exercício, os valores e as datas comparadas.
Responda SOMENTE com JSON: {"resumo":"texto curto","melhorou":["..."],"piorou":["..."],"observacoes":["..."]}
Dados: ${JSON.stringify(analysisPayload)}`;

  const response = await aiModel.generateContent(prompt);
  return JSON.parse(response.response.text()) as AIAnalysisResult;
}
