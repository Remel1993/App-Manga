import type {
  DailyChallengeProgress,
  LayerMeta,
  MangaPageData,
  SpeechItem,
  StudioMode,
  StudioTheme,
} from '../types/studio';

const DB_NAME = 'tintastudio_db';
const DB_VERSION = 1;
const STORE_NAME = 'artwork';
const ARTWORK_KEY = 'current_project';

const META_STORAGE_KEY = 'tintastudio_meta_v2';
const CHALLENGE_STORAGE_KEY = 'tintastudio_challenges_v1';

export interface SavedMetaPrefs {
  theme: StudioTheme;
  mode: StudioMode;
  leftHanded: boolean;
  color: string;
  colorHistory: string[];
  favoriteColors: string[];
}

export interface PersistedProject {
  version?: number;
  width: number;
  height: number;
  pages?: MangaPageData[];
  activePageId?: string;
  // Backwards-compatible fields for single-page projects
  layers: LayerMeta[];
  activeLayerId: string;
  layerPngs: Record<string, string>;
  speechItems: SpeechItem[];
  updatedAt: number;
}

export function loadPrefs(): SavedMetaPrefs {
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const validTheme: StudioTheme =
        parsed.theme === 'dark' || parsed.theme === 'neutral' ? parsed.theme : 'light';
      return {
        theme: validTheme,
        mode: parsed.mode === 'manga' ? 'manga' : 'conventional',
        leftHanded: Boolean(parsed.leftHanded),
        color: typeof parsed.color === 'string' ? parsed.color : '#111827',
        colorHistory: Array.isArray(parsed.colorHistory)
          ? parsed.colorHistory
          : ['#111827', '#2563EB', '#DC2626', '#16A34A', '#F59E0B'],
        favoriteColors: Array.isArray(parsed.favoriteColors)
          ? parsed.favoriteColors
          : ['#111827', '#FFFFFF', '#2563EB', '#E11D48', '#0D9488'],
      };
    }
  } catch {
    // ignore storage read error
  }
  return {
    theme: 'light',
    mode: 'conventional',
    leftHanded: false,
    color: '#111827',
    colorHistory: ['#111827', '#2563EB', '#DC2626', '#16A34A', '#F59E0B'],
    favoriteColors: ['#111827', '#FFFFFF', '#2563EB', '#E11D48', '#0D9488'],
  };
}

export function savePrefs(prefs: SavedMetaPrefs): void {
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadChallengeProgress(): DailyChallengeProgress {
  try {
    const raw = localStorage.getItem(CHALLENGE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
        streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
        lastCompletedDate:
          typeof parsed.lastCompletedDate === 'string' ? parsed.lastCompletedDate : null,
      };
    }
  } catch {
    // ignore
  }
  return { completedIds: [], streak: 0, lastCompletedDate: null };
}

export function saveChallengeProgress(progress: DailyChallengeProgress): void {
  try {
    localStorage.setItem(CHALLENGE_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveProjectToBrowser(project: PersistedProject): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(project, ARTWORK_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // fallback silently
  }
}

export async function loadProjectFromBrowser(): Promise<PersistedProject | null> {
  try {
    const db = await openDb();
    const result = await new Promise<PersistedProject | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(ARTWORK_KEY);
      req.onsuccess = () => resolve((req.result as PersistedProject) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}
