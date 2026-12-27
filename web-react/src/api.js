const API_BASE = import.meta.env.VITE_API_URL || '/api';
const STORAGE_NOTES_KEY = 'corely_notes_v1';
const STORAGE_SESSIONS_KEY = 'corely_sessions_v1';
const STORAGE_PREFS_KEY = 'corely_prefs_v1';

const DEFAULT_NOTES = [
  {
    id: 'seed-1',
    title: 'Study Plan — Finals Week',
    body: 'Keep phone on Do Not Disturb and run 25-minute focus blocks.',
    folder: 'Study',
    tags: ['study', 'exams'],
    priority: 'high',
    pinned: true,
    color: 'default',
    checklist: [
      { id: 'c1', text: 'Review Data Structures chapter 4', done: true },
      { id: 'c2', text: 'Practice 5 SQL join problems', done: false },
      { id: 'c3', text: 'Summarize Operating Systems notes', done: false },
      { id: 'c4', text: 'Take a 10-minute walk break', done: false },
    ],
    createdAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
  },
  {
    id: 'seed-2',
    title: 'Daily Todo List',
    body: 'Small consistent steps beat cramming.',
    folder: 'Personal',
    tags: ['daily', 'routine'],
    priority: 'medium',
    pinned: true,
    color: 'default',
    checklist: [
      { id: 'c5', text: 'Morning hydration & stretch', done: true },
      { id: 'c6', text: 'Finish React UI polish', done: true },
      { id: 'c7', text: 'Push Docker setup to repo', done: false },
      { id: 'c8', text: 'Read 20 pages before sleep', done: false },
    ],
    createdAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'seed-3',
    title: 'Project Ideas',
    body: 'Weekend builds to sharpen Python, React, and Flutter skills.',
    folder: 'Work',
    tags: ['ideas', 'dev'],
    priority: 'low',
    pinned: false,
    color: 'default',
    checklist: [
      { id: 'c9', text: 'Add widgets for quick focus timer', done: false },
      { id: 'c10', text: 'Cloud sync across mobile & web', done: false },
      { id: 'c11', text: 'Voice note capture prototype', done: false },
    ],
    createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
  },
];

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      signal: controller.signal,
      ...options,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  async loadNotes() {
    try {
      const notes = await request('/notes');
      writeLocal(STORAGE_NOTES_KEY, notes);
      return { notes, online: true };
    } catch {
      const local = readLocal(STORAGE_NOTES_KEY, DEFAULT_NOTES);
      return { notes: local, online: false };
    }
  },

  async createNote(note) {
    const now = new Date().toISOString();
    try {
      const created = await request('/notes', {
        method: 'POST',
        body: JSON.stringify(note),
      });
      return created;
    } catch {
      return {
        ...note,
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: now,
        updatedAt: now,
      };
    }
  },

  async updateNote(id, updates) {
    try {
      if (String(id).startsWith('local-') || String(id).startsWith('seed-')) {
        throw new Error('local note');
      }
      return await request(`/notes/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
    } catch {
      return { id, ...updates, updatedAt: new Date().toISOString() };
    }
  },

  async deleteNote(id) {
    try {
      if (!String(id).startsWith('local-') && !String(id).startsWith('seed-')) {
        await request(`/notes/${id}`, { method: 'DELETE' });
      }
    } catch {
      // Handled locally
    }
  },

  saveNotesLocal(notes) {
    writeLocal(STORAGE_NOTES_KEY, notes);
  },

  async loadSessions() {
    try {
      const sessions = await request('/focus/sessions?limit=30');
      writeLocal(STORAGE_SESSIONS_KEY, sessions);
      return sessions;
    } catch {
      return readLocal(STORAGE_SESSIONS_KEY, []);
    }
  },

  async logSession(session) {
    const fallback = {
      ...session,
      id: `sess-${Date.now()}`,
      completedAt: new Date().toISOString(),
    };
    try {
      const saved = await request('/focus/sessions', {
        method: 'POST',
        body: JSON.stringify(session),
      });
      const current = readLocal(STORAGE_SESSIONS_KEY, []);
      writeLocal(STORAGE_SESSIONS_KEY, [saved, ...current].slice(0, 50));
      return saved;
    } catch {
      const current = readLocal(STORAGE_SESSIONS_KEY, []);
      writeLocal(STORAGE_SESSIONS_KEY, [fallback, ...current].slice(0, 50));
      return fallback;
    }
  },

  async loadPreferences() {
    try {
      const prefs = await request('/preferences');
      writeLocal(STORAGE_PREFS_KEY, prefs);
      return prefs;
    } catch {
      return readLocal(STORAGE_PREFS_KEY, {
        theme: 'light',
        defaultFocusMinutes: 25,
        soundEnabled: true,
      });
    }
  },

  async savePreferences(prefs) {
    writeLocal(STORAGE_PREFS_KEY, prefs);
    try {
      await request('/preferences', {
        method: 'PUT',
        body: JSON.stringify(prefs),
      });
    } catch {
      // Persisted in localStorage
    }
  },
};
