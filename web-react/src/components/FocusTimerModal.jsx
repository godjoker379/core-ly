import React, { useState } from 'react';
import { Play, Pause, RotateCcw, X, Volume2, VolumeX, Flame, Coffee } from 'lucide-react';

const PRESETS = [
  { id: 'focus', label: 'Focus', minutes: 25 },
  { id: 'deep', label: 'Deep Study', minutes: 50 },
  { id: 'short_break', label: 'Short Break', minutes: 5 },
  { id: 'long_break', label: 'Long Break', minutes: 15 },
];

export default function FocusTimerModal({
  isOpen,
  onClose,
  mode,
  secondsLeft,
  totalSeconds,
  isRunning,
  onToggleRun,
  onReset,
  onSelectPreset,
  activeNoteTitle,
  sessionsToday,
  focusMinutesToday,
  soundEnabled,
  onToggleSound,
}) {
  const [customMinutes, setCustomMinutes] = useState('35');

  if (!isOpen) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const progress = totalSeconds > 0 ? 1 - secondsLeft / totalSeconds : 0;
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - progress);
  const isBreak = mode === 'short_break' || mode === 'long_break';

  const handleApplyCustom = (e) => {
    e.preventDefault();
    const parsed = parseInt(customMinutes, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 180) {
      onSelectPreset('custom', parsed);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl p-6 shadow-2xl border"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {isBreak ? (
              <Coffee size={18} style={{ color: 'var(--accent)' }} />
            ) : (
              <Flame size={18} style={{ color: 'var(--accent)' }} />
            )}
            <h2 className="text-lg font-semibold">Study Focus Timer</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onToggleSound}
              title={soundEnabled ? 'Mute completion chime' : 'Enable completion chime'}
              className="p-2 rounded-full transition hover:opacity-80"
              style={{ backgroundColor: 'var(--surface-hover)' }}
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full transition hover:opacity-80"
              style={{ backgroundColor: 'var(--surface-hover)' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Linked task */}
        <div
          className="text-xs px-3 py-2 rounded-xl mb-5 truncate"
          style={{ backgroundColor: 'var(--surface-hover)', color: 'var(--muted)' }}
        >
          Focusing on:{' '}
          <span className="font-medium" style={{ color: 'var(--text)' }}>
            {activeNoteTitle || 'General Study Session'}
          </span>
        </div>

        {/* Mode Presets */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {PRESETS.map((preset) => {
            const active = mode === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => onSelectPreset(preset.id, preset.minutes)}
                className="py-2 px-1 rounded-xl text-xs font-medium transition border"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? 'var(--accent)' : 'var(--muted)',
                }}
              >
                <div>{preset.label}</div>
                <div className="opacity-80 mt-0.5">{preset.minutes}m</div>
              </button>
            );
          })}
        </div>

        {/* Circular Timer Ring */}
        <div className="flex justify-center mb-6">
          <div className="relative w-56 h-56 flex items-center justify-center">
            <svg className="w-56 h-56 -rotate-90" viewBox="0 0 216 216">
              <circle
                cx="108"
                cy="108"
                r={radius}
                fill="none"
                stroke="var(--border)"
                strokeWidth="10"
              />
              <circle
                cx="108"
                cy="108"
                r={radius}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                style={{ transition: 'stroke-dashoffset 0.5s linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-bold tracking-tight tabular-nums">{formatted}</span>
              <span className="text-xs mt-1 uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                {isRunning ? (isBreak ? 'Resting' : 'Focusing') : 'Paused'}
              </span>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <button
            onClick={onReset}
            className="p-3 rounded-full border transition hover:opacity-80"
            style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
            title="Reset timer"
          >
            <RotateCcw size={18} />
          </button>
          <button
            onClick={onToggleRun}
            className="flex items-center gap-2 px-8 py-3 rounded-full font-semibold shadow-sm transition hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
            }}
          >
            {isRunning ? <Pause size={18} /> : <Play size={18} />}
            {isRunning ? 'Pause' : 'Start Focus'}
          </button>
        </div>

        {/* Custom duration + Stats */}
        <div className="flex items-center justify-between pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <form onSubmit={handleApplyCustom} className="flex items-center gap-2">
            <input
              type="number"
              min="1"
              max="180"
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value)}
              className="w-16 px-2.5 py-1.5 text-sm rounded-lg border text-center"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg text-xs font-medium border transition hover:opacity-80"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              Set min
            </button>
          </form>
          <div className="text-right text-xs" style={{ color: 'var(--muted)' }}>
            <div className="font-semibold" style={{ color: 'var(--text)' }}>
              {focusMinutesToday} min today
            </div>
            <div>{sessionsToday} sessions logged</div>
          </div>
        </div>
      </div>
    </div>
  );
}
