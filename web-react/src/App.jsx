import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Pin,
  Trash2,
  Timer,
  Palette,
  Check,
  Download,
  Copy,
  Tag,
  X,
  ArrowUp,
  ArrowDown,
  BookOpen,
  Folder,
  CheckCircle2,
  Circle,
  Sparkles,
  Wifi,
  WifiOff,
  Menu,
} from 'lucide-react';
import { api } from './api';
import { THEMES, applyTheme } from './themes';
import FocusTimerModal from './components/FocusTimerModal';

const FOLDERS = ['All Notes', 'Pinned', 'Study', 'Personal', 'Work', 'Completed'];

const PRIORITY_COLORS = {
  high: { bg: 'rgba(220, 38, 38, 0.12)', text: '#dc2626', label: 'High' },
  medium: { bg: 'rgba(217, 155, 0, 0.14)', text: '#b47b00', label: 'Medium' },
  low: { bg: 'rgba(46, 125, 91, 0.14)', text: '#2e7d5b', label: 'Low' },
};

function playChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.18 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.55);
    });
  } catch {
    // Audio playback blocked or unavailable
  }
}

function formatRelativeTime(iso) {
  if (!iso) return '';
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function makeChecklistId() {
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [notes, setNotes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeFolder, setActiveFolder] = useState('All Notes');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('updated');
  const [online, setOnline] = useState(false);

  const [theme, setTheme] = useState('light');
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mobileListOpen, setMobileListOpen] = useState(true);

  const [newTaskText, setNewTaskText] = useState('');
  const [newTagText, setNewTagText] = useState('');

  // Focus timer state
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerMode, setTimerMode] = useState('focus');
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [sessions, setSessions] = useState([]);

  const searchInputRef = useRef(null);
  const saveTimerRef = useRef(null);

  // Initial load
  useEffect(() => {
    let active = true;
    (async () => {
      const [{ notes: loadedNotes, online: isOnline }, loadedSessions, prefs] = await Promise.all([
        api.loadNotes(),
        api.loadSessions(),
        api.loadPreferences(),
      ]);
      if (!active) return;
      setNotes(loadedNotes);
      setOnline(isOnline);
      setSessions(loadedSessions);
      if (loadedNotes.length > 0) setSelectedId(loadedNotes[0].id);
      if (prefs?.theme && THEMES[prefs.theme]) {
        setTheme(prefs.theme);
        applyTheme(prefs.theme);
      } else {
        applyTheme('light');
      }
      if (typeof prefs?.soundEnabled === 'boolean') setSoundEnabled(prefs.soundEnabled);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist notes locally whenever they change
  useEffect(() => {
    if (notes.length > 0) {
      api.saveNotesLocal(notes);
    }
  }, [notes]);

  // Ctrl+K / Cmd+K search shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Countdown effect for Study Focus Timer
  useEffect(() => {
    if (!isTimerRunning) return undefined;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          if (soundEnabled) playChime();
          const durationMinutes = Math.max(1, Math.round(totalSeconds / 60));
          const activeNote = notes.find((n) => n.id === selectedId);
          api
            .logSession({
              noteId: activeNote?.id || null,
              noteTitle: activeNote?.title || 'Study Session',
              durationMinutes,
              mode: timerMode,
            })
            .then((saved) => setSessions((s) => [saved, ...s]));
          return totalSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning, totalSeconds, timerMode, soundEnabled, notes, selectedId]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === selectedId) || null,
    [notes, selectedId]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = notes.filter((n) => {
      if (activeFolder === 'Pinned' && !n.pinned) return false;
      if (activeFolder === 'Completed') {
        const items = n.checklist || [];
        if (items.length === 0 || !items.every((i) => i.done)) return false;
      } else if (!['All Notes', 'Pinned'].includes(activeFolder) && n.folder !== activeFolder) {
        return false;
      }

      if (!q) return true;
      const inTitle = (n.title || '').toLowerCase().includes(q);
      const inBody = (n.body || '').toLowerCase().includes(q);
      const inFolder = (n.folder || '').toLowerCase().includes(q);
      const inTags = (n.tags || []).some((t) => t.toLowerCase().includes(q));
      const inTasks = (n.checklist || []).some((c) => c.text.toLowerCase().includes(q));
      return inTitle || inBody || inFolder || inTags || inTasks;
    });

    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
      if (sortBy === 'created') return new Date(b.createdAt) - new Date(a.createdAt);
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
  }, [notes, activeFolder, searchQuery, sortBy]);

  const stats = useMemo(() => {
    const totalTasks = notes.reduce((acc, n) => acc + (n.checklist?.length || 0), 0);
    const doneTasks = notes.reduce(
      (acc, n) => acc + (n.checklist?.filter((c) => c.done).length || 0),
      0
    );
    const todayStr = new Date().toISOString().slice(0, 10);
    const todaySessions = sessions.filter((s) => (s.completedAt || '').startsWith(todayStr));
    const focusMinutesToday = todaySessions
      .filter((s) => ['focus', 'deep', 'custom'].includes(s.mode))
      .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
    return {
      totalNotes: notes.length,
      totalTasks,
      doneTasks,
      sessionsToday: todaySessions.length,
      focusMinutesToday,
    };
  }, [notes, sessions]);

  const scheduleRemoteSave = (id, updates) => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      api.updateNote(id, updates);
    }, 350);
  };

  const updateActiveNote = (patch) => {
    if (!activeNote) return;
    const updated = { ...activeNote, ...patch, updatedAt: new Date().toISOString() };
    setNotes((prev) => prev.map((n) => (n.id === activeNote.id ? updated : n)));
    scheduleRemoteSave(activeNote.id, patch);
  };

  const handleCreateNote = async () => {
    const folder =
      ['Study', 'Personal', 'Work'].includes(activeFolder) ? activeFolder : 'Personal';
    const created = await api.createNote({
      title: 'New Todo List',
      body: '',
      folder,
      tags: [],
      priority: 'medium',
      pinned: activeFolder === 'Pinned',
      color: 'default',
      checklist: [{ id: makeChecklistId(), text: 'First task', done: false }],
    });
    setNotes((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setMobileListOpen(false);
  };

  const handleDeleteNote = async (id) => {
    await api.deleteNote(id);
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id || null);
      }
      return next;
    });
  };

  const handleDuplicateNote = async () => {
    if (!activeNote) return;
    const created = await api.createNote({
      title: `${activeNote.title} (Copy)`,
      body: activeNote.body,
      folder: activeNote.folder,
      tags: [...(activeNote.tags || [])],
      priority: activeNote.priority,
      pinned: false,
      color: activeNote.color,
      checklist: (activeNote.checklist || []).map((c) => ({ ...c, id: makeChecklistId() })),
    });
    setNotes((prev) => [created, ...prev]);
    setSelectedId(created.id);
  };

  const handleExportMarkdown = () => {
    if (!activeNote) return;
    const lines = [
      `# ${activeNote.title || 'Untitled Note'}`,
      '',
      activeNote.body || '',
      '',
      ...(activeNote.checklist || []).map((c) => `- [${c.done ? 'x' : ' '}] ${c.text}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeNote.title || 'note').toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddChecklistItem = (e) => {
    e.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed || !activeNote) return;
    const checklist = [...(activeNote.checklist || []), { id: makeChecklistId(), text: trimmed, done: false }];
    updateActiveNote({ checklist });
    setNewTaskText('');
  };

  const handleToggleItem = (itemId) => {
    if (!activeNote) return;
    const checklist = activeNote.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c));
    updateActiveNote({ checklist });
  };

  const handleEditItemText = (itemId, text) => {
    if (!activeNote) return;
    const checklist = activeNote.checklist.map((c) => (c.id === itemId ? { ...c, text } : c));
    updateActiveNote({ checklist });
  };

  const handleRemoveItem = (itemId) => {
    if (!activeNote) return;
    const checklist = activeNote.checklist.filter((c) => c.id !== itemId);
    updateActiveNote({ checklist });
  };

  const handleMoveItem = (index, direction) => {
    if (!activeNote) return;
    const list = [...activeNote.checklist];
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    updateActiveNote({ checklist: list });
  };

  const handleClearCompleted = () => {
    if (!activeNote) return;
    const checklist = activeNote.checklist.filter((c) => !c.done);
    updateActiveNote({ checklist });
  };

  const handleAddTag = (e) => {
    e.preventDefault();
    const clean = newTagText.trim().toLowerCase().replace(/^#/, '');
    if (!clean || !activeNote || activeNote.tags.includes(clean)) return;
    updateActiveNote({ tags: [...activeNote.tags, clean] });
    setNewTagText('');
  };

  const handleRemoveTag = (tag) => {
    if (!activeNote) return;
    updateActiveNote({ tags: activeNote.tags.filter((t) => t !== tag) });
  };

  const handleThemeSelect = (themeId) => {
    setTheme(themeId);
    applyTheme(themeId);
    setShowThemeMenu(false);
    api.savePreferences({ theme: themeId, defaultFocusMinutes: 25, soundEnabled });
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    api.savePreferences({ theme, defaultFocusMinutes: 25, soundEnabled: next });
  };

  const handleSelectPreset = (modeId, minutes) => {
    setIsTimerRunning(false);
    setTimerMode(modeId);
    const secs = minutes * 60;
    setTotalSeconds(secs);
    setSecondsLeft(secs);
  };

  const miniTimer = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  const checklistDone = activeNote ? (activeNote.checklist || []).filter((c) => c.done).length : 0;
  const checklistTotal = activeNote ? (activeNote.checklist || []).length : 0;
  const checklistPercent = checklistTotal > 0 ? Math.round((checklistDone / checklistTotal) * 100) : 0;

  return (
    <div
      className="h-screen w-full flex overflow-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Left Sidebar (Folders + Stats + Search) */}
      <aside
        className={`${
          mobileListOpen ? 'flex' : 'hidden'
        } md:flex flex-col w-full md:w-80 lg:w-88 shrink-0 border-r h-full`}
        style={{ backgroundColor: 'var(--sidebar)', borderColor: 'var(--border)' }}
      >
        {/* Brand Header */}
        <div className="px-4 pt-4 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shadow-sm"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              <BookOpen size={16} />
            </div>
            <div>
              <h1 className="font-bold text-base leading-none tracking-tight">core-ly</h1>
              <div className="flex items-center gap-1 text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                {online ? <Wifi size={10} /> : <WifiOff size={10} />}
                <span>{online ? 'MongoDB synced' : 'Local mode'}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {/* Theme Picker */}
            <div className="relative">
              <button
                onClick={() => setShowThemeMenu((v) => !v)}
                className="p-2 rounded-xl transition hover:opacity-80"
                style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
                title="Switch theme"
              >
                <Palette size={16} />
              </button>
              {showThemeMenu && (
                <div
                  className="absolute right-0 mt-2 w-40 rounded-2xl p-1.5 shadow-xl border z-40"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  {Object.values(THEMES).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => handleThemeSelect(t.id)}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium transition hover:opacity-80"
                      style={{
                        backgroundColor: theme === t.id ? 'var(--accent-soft)' : 'transparent',
                        color: 'var(--text)',
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full border"
                          style={{ backgroundColor: t.swatch, borderColor: 'var(--border)' }}
                        />
                        {t.label}
                      </span>
                      {theme === t.id && <Check size={13} style={{ color: 'var(--accent)' }} />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={handleCreateNote}
              className="p-2 rounded-xl shadow-sm transition hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              title="New Note"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="px-4 pb-3">
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl border"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <Search size={15} style={{ color: 'var(--muted)' }} />
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes & tasks... (Ctrl+K)"
              className="w-full text-sm bg-transparent"
              style={{ color: 'var(--text)' }}
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} style={{ color: 'var(--muted)' }}>
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Folder Chips */}
        <div className="px-4 pb-3 flex gap-1.5 overflow-x-auto no-scrollbar">
          {FOLDERS.map((folder) => {
            const active = activeFolder === folder;
            return (
              <button
                key={folder}
                onClick={() => setActiveFolder(folder)}
                className="px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition border"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? 'var(--accent-text)' : 'var(--muted)',
                }}
              >
                {folder}
              </button>
            );
          })}
        </div>

        {/* Sort + Count */}
        <div className="px-4 pb-2 flex items-center justify-between text-[11px]" style={{ color: 'var(--muted)' }}>
          <span>{filteredNotes.length} notes</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="bg-transparent text-[11px] font-medium outline-none cursor-pointer"
            style={{ color: 'var(--muted)' }}
          >
            <option value="updated">Sort: Updated</option>
            <option value="created">Sort: Created</option>
            <option value="title">Sort: Title</option>
          </select>
        </div>

        {/* Notes List */}
        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2">
          {filteredNotes.length === 0 ? (
            <div className="text-center py-12 px-4 text-sm" style={{ color: 'var(--muted)' }}>
              <Sparkles size={24} className="mx-auto mb-2 opacity-60" />
              <p>No notes match your search.</p>
              <button
                onClick={handleCreateNote}
                className="mt-3 text-xs font-semibold px-3 py-1.5 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                Create a new note
              </button>
            </div>
          ) : (
            filteredNotes.map((note) => {
              const isSelected = note.id === selectedId;
              const items = note.checklist || [];
              const doneCount = items.filter((i) => i.done).length;
              return (
                <button
                  key={note.id}
                  onClick={() => {
                    setSelectedId(note.id);
                    setMobileListOpen(false);
                  }}
                  className="w-full text-left p-3.5 rounded-2xl border transition"
                  style={{
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--surface)',
                    borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-sm truncate">
                      {note.title || 'Untitled Note'}
                    </h3>
                    {note.pinned && (
                      <Pin size={12} className="shrink-0 mt-1" style={{ color: 'var(--accent)' }} />
                    )}
                  </div>
                  <p className="text-xs mt-1 truncate" style={{ color: 'var(--muted)' }}>
                    {note.body || (items[0]?.text ? `• ${items[0].text}` : 'No additional text')}
                  </p>
                  <div className="flex items-center justify-between mt-2.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Folder size={10} />
                        {note.folder}
                      </span>
                      {items.length > 0 && (
                        <span className="font-medium" style={{ color: 'var(--text)' }}>
                          {doneCount}/{items.length} done
                        </span>
                      )}
                    </div>
                    <span>{formatRelativeTime(note.updatedAt)}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Bottom Focus Summary Card */}
        <div
          className="m-3 p-3 rounded-2xl border flex items-center justify-between"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="text-xs">
            <div className="font-semibold">
              {stats.doneTasks}/{stats.totalTasks} tasks done
            </div>
            <div style={{ color: 'var(--muted)' }}>
              {stats.focusMinutesToday} min studied today
            </div>
          </div>
          <button
            onClick={() => setTimerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Timer size={14} />
            {isTimerRunning ? miniTimer : 'Focus'}
          </button>
        </div>
      </aside>

      {/* Main Editor Pane */}
      <main
        className={`${
          mobileListOpen ? 'hidden md:flex' : 'flex'
        } flex-1 flex-col h-full overflow-hidden`}
        style={{ backgroundColor: 'var(--bg)' }}
      >
        {/* Top Toolbar */}
        <header
          className="h-14 px-4 md:px-6 border-b flex items-center justify-between shrink-0"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMobileListOpen(true)}
              className="md:hidden p-2 rounded-xl"
              style={{ backgroundColor: 'var(--surface-hover)' }}
              aria-label="Back to notes"
            >
              <Menu size={16} />
            </button>
            {activeNote && (
              <div className="flex items-center gap-2 text-xs">
                <select
                  value={activeNote.folder}
                  onChange={(e) => updateActiveNote({ folder: e.target.value })}
                  className="px-2.5 py-1 rounded-lg border font-medium outline-none"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <option value="Study">Study</option>
                  <option value="Personal">Personal</option>
                  <option value="Work">Work</option>
                </select>
                <select
                  value={activeNote.priority}
                  onChange={(e) => updateActiveNote({ priority: e.target.value })}
                  className="px-2.5 py-1 rounded-lg font-medium outline-none"
                  style={{
                    backgroundColor: PRIORITY_COLORS[activeNote.priority]?.bg,
                    color: PRIORITY_COLORS[activeNote.priority]?.text,
                  }}
                >
                  <option value="high">High Priority</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {/* Persistent Focus Timer Pill */}
            <button
              onClick={() => setTimerOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition hover:opacity-85"
              style={{
                backgroundColor: isTimerRunning ? 'var(--accent-soft)' : 'transparent',
                borderColor: isTimerRunning ? 'var(--accent)' : 'var(--border)',
                color: isTimerRunning ? 'var(--accent)' : 'var(--text)',
              }}
            >
              <Timer size={14} />
              <span className="tabular-nums">{miniTimer}</span>
            </button>

            {activeNote && (
              <>
                <button
                  onClick={() => updateActiveNote({ pinned: !activeNote.pinned })}
                  className="p-2 rounded-xl transition hover:opacity-80"
                  style={{
                    backgroundColor: activeNote.pinned ? 'var(--accent-soft)' : 'transparent',
                    color: activeNote.pinned ? 'var(--accent)' : 'var(--muted)',
                  }}
                  title={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                >
                  <Pin size={16} />
                </button>
                <button
                  onClick={handleDuplicateNote}
                  className="p-2 rounded-xl transition hover:opacity-80"
                  style={{ color: 'var(--muted)' }}
                  title="Duplicate note"
                >
                  <Copy size={16} />
                </button>
                <button
                  onClick={handleExportMarkdown}
                  className="p-2 rounded-xl transition hover:opacity-80"
                  style={{ color: 'var(--muted)' }}
                  title="Export as Markdown"
                >
                  <Download size={16} />
                </button>
                <button
                  onClick={() => handleDeleteNote(activeNote.id)}
                  className="p-2 rounded-xl transition hover:opacity-80"
                  style={{ color: 'var(--danger)' }}
                  title="Delete note"
                >
                  <Trash2 size={16} />
                </button>
              </>
            )}
          </div>
        </header>

        {/* Editor Body */}
        {!activeNote ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center" style={{ color: 'var(--muted)' }}>
            <BookOpen size={40} className="mb-3 opacity-40" />
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
              Select a note or create a new list
            </h2>
            <p className="text-sm mt-1 max-w-sm">
              Capture checklists, organize study notes, and launch a Pomodoro focus timer.
            </p>
            <button
              onClick={handleCreateNote}
              className="mt-5 px-5 py-2.5 rounded-full text-sm font-semibold shadow-sm"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              + New Todo List
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 md:px-12 py-8 max-w-3xl w-full mx-auto">
            <div className="text-[11px] mb-2" style={{ color: 'var(--muted)' }}>
              Updated {formatRelativeTime(activeNote.updatedAt)}
            </div>

            {/* Title */}
            <input
              value={activeNote.title}
              onChange={(e) => updateActiveNote({ title: e.target.value })}
              placeholder="Note title..."
              className="w-full text-3xl font-bold tracking-tight bg-transparent mb-3"
              style={{ color: 'var(--text)' }}
            />

            {/* Body */}
            <textarea
              value={activeNote.body}
              onChange={(e) => updateActiveNote({ body: e.target.value })}
              placeholder="Write a quick note, study reminder, or summary..."
              rows={3}
              className="w-full text-sm leading-relaxed bg-transparent resize-none mb-6"
              style={{ color: 'var(--muted)' }}
            />

            {/* Progress Bar */}
            {checklistTotal > 0 && (
              <div className="mb-6">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium">Checklist Progress</span>
                  <span style={{ color: 'var(--muted)' }}>
                    {checklistDone}/{checklistTotal} ({checklistPercent}%)
                  </span>
                </div>
                <div
                  className="h-2 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--border)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${checklistPercent}%`,
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                </div>
              </div>
            )}

            {/* Apple Notes-style Checklist */}
            <div
              className="rounded-2xl border p-4 mb-6"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                  Todo Checklist
                </h3>
                {checklistDone > 0 && (
                  <button
                    onClick={handleClearCompleted}
                    className="text-xs font-medium hover:underline"
                    style={{ color: 'var(--muted)' }}
                  >
                    Clear completed
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {(activeNote.checklist || []).map((item, idx) => (
                  <div
                    key={item.id}
                    className="group flex items-center gap-3 px-2 py-2 rounded-xl transition"
                    style={{ backgroundColor: 'transparent' }}
                  >
                    <button
                      onClick={() => handleToggleItem(item.id)}
                      className="shrink-0 transition hover:scale-105"
                      style={{ color: item.done ? 'var(--accent)' : 'var(--muted)' }}
                      aria-label={item.done ? 'Mark incomplete' : 'Mark complete'}
                    >
                      {item.done ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                    </button>
                    <input
                      value={item.text}
                      onChange={(e) => handleEditItemText(item.id, e.target.value)}
                      className={`flex-1 text-sm bg-transparent ${
                        item.done ? 'line-through opacity-55' : ''
                      }`}
                      style={{ color: 'var(--text)' }}
                    />
                    <div className="hidden group-hover:flex items-center gap-1">
                      <button
                        onClick={() => handleMoveItem(idx, -1)}
                        className="p-1 rounded hover:opacity-70"
                        style={{ color: 'var(--muted)' }}
                        title="Move up"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        onClick={() => handleMoveItem(idx, 1)}
                        className="p-1 rounded hover:opacity-70"
                        style={{ color: 'var(--muted)' }}
                        title="Move down"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        onClick={() => handleRemoveItem(item.id)}
                        className="p-1 rounded hover:opacity-70"
                        style={{ color: 'var(--danger)' }}
                        title="Remove task"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add new item */}
              <form onSubmit={handleAddChecklistItem} className="flex items-center gap-2 mt-3 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
                <Plus size={16} style={{ color: 'var(--accent)' }} />
                <input
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="Add a todo item and press Enter..."
                  className="flex-1 text-sm bg-transparent"
                  style={{ color: 'var(--text)' }}
                />
                <button
                  type="submit"
                  className="px-3 py-1 rounded-lg text-xs font-semibold transition hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  Add
                </button>
              </form>
            </div>

            {/* Tags */}
            <div className="flex flex-wrap items-center gap-2">
              <Tag size={14} style={{ color: 'var(--muted)' }} />
              {(activeNote.tags || []).map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium"
                  style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
                >
                  #{tag}
                  <button onClick={() => handleRemoveTag(tag)} style={{ color: 'var(--muted)' }}>
                    <X size={11} />
                  </button>
                </span>
              ))}
              <form onSubmit={handleAddTag}>
                <input
                  value={newTagText}
                  onChange={(e) => setNewTagText(e.target.value)}
                  placeholder="+ add tag"
                  className="text-xs px-2.5 py-1 rounded-full bg-transparent border border-dashed w-24"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </form>
            </div>
          </div>
        )}
      </main>

      <FocusTimerModal
        isOpen={timerOpen}
        onClose={() => setTimerOpen(false)}
        mode={timerMode}
        secondsLeft={secondsLeft}
        totalSeconds={totalSeconds}
        isRunning={isTimerRunning}
        onToggleRun={() => setIsTimerRunning((r) => !r)}
        onReset={() => {
          setIsTimerRunning(false);
          setSecondsLeft(totalSeconds);
        }}
        onSelectPreset={handleSelectPreset}
        activeNoteTitle={activeNote?.title}
        sessionsToday={stats.sessionsToday}
        focusMinutesToday={stats.focusMinutesToday}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
      />
    </div>
  );
}
