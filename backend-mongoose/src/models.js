const mongoose = require('mongoose');

const checklistItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
    done: { type: Boolean, default: false },
  },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    title: { type: String, default: 'Untitled Note', maxlength: 200, trim: true },
    body: { type: String, default: '' },
    folder: { type: String, default: 'Personal', maxlength: 60, index: true },
    tags: { type: [String], default: [], index: true },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    pinned: { type: Boolean, default: false, index: true },
    color: { type: String, default: 'default' },
    checklist: { type: [checklistItemSchema], default: [] },
  },
  {
    collection: 'notes',
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

noteSchema.index({ title: 'text', body: 'text', tags: 'text', 'checklist.text': 'text' });

const focusSessionSchema = new mongoose.Schema(
  {
    noteId: { type: String, default: null },
    noteTitle: { type: String, default: 'Study Session', maxlength: 200 },
    durationMinutes: { type: Number, required: true, min: 1, max: 240 },
    mode: {
      type: String,
      enum: ['focus', 'deep', 'short_break', 'long_break', 'custom'],
      default: 'focus',
    },
    completedAt: { type: Date, default: Date.now, index: true },
  },
  {
    collection: 'focus_sessions',
    versionKey: false,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

const preferenceSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'default' },
    theme: {
      type: String,
      enum: ['light', 'dark', 'sepia', 'sage', 'ocean'],
      default: 'light',
    },
    defaultFocusMinutes: { type: Number, default: 25, min: 1, max: 180 },
    soundEnabled: { type: Boolean, default: true },
  },
  {
    collection: 'preferences',
    versionKey: false,
  }
);

const Note = mongoose.model('Note', noteSchema);
const FocusSession = mongoose.model('FocusSession', focusSessionSchema);
const Preference = mongoose.model('Preference', preferenceSchema);

module.exports = { Note, FocusSession, Preference };
