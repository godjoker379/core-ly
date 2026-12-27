require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { Note, FocusSession, Preference } = require('./models');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URL = process.env.MONGODB_URL || 'mongodb://localhost:27017/corely';

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  const readyState = mongoose.connection.readyState;
  res.json({
    status: 'ok',
    service: 'backend-mongoose',
    mongodb: readyState === 1 ? 'connected' : 'disconnected',
  });
});

app.get('/api/notes', async (req, res) => {
  try {
    const { q, folder, pinned, sort = 'updated' } = req.query;
    const filter = {};

    if (folder && folder.toLowerCase() !== 'all' && folder.toLowerCase() !== 'all notes') {
      filter.folder = folder;
    }
    if (pinned === 'true') filter.pinned = true;
    if (pinned === 'false') filter.pinned = false;

    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [
        { title: regex },
        { body: regex },
        { tags: regex },
        { folder: regex },
        { 'checklist.text': regex },
      ];
    }

    const sortMap = {
      updated: { pinned: -1, updatedAt: -1 },
      created: { pinned: -1, createdAt: -1 },
      title: { pinned: -1, title: 1 },
    };

    const notes = await Note.find(filter).sort(sortMap[sort] || sortMap.updated).limit(500);
    res.json(notes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notes', async (req, res) => {
  try {
    const note = await Note.create(req.body);
    res.status(201).json(note);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/notes/:id', async (req, res) => {
  try {
    const note = await Note.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!note) return res.status(404).json({ error: 'Note not found' });
    res.json(note);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/notes/:id', async (req, res) => {
  try {
    const deleted = await Note.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Note not found' });
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/focus/sessions', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '30', 10), 200);
    const sessions = await FocusSession.find().sort({ completedAt: -1 }).limit(limit);
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/focus/sessions', async (req, res) => {
  try {
    const session = await FocusSession.create(req.body);
    res.status(201).json(session);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/preferences', async (req, res) => {
  try {
    const pref = await Preference.findById('default');
    res.json(pref || { theme: 'light', defaultFocusMinutes: 25, soundEnabled: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/preferences', async (req, res) => {
  try {
    const pref = await Preference.findByIdAndUpdate(
      'default',
      { $set: req.body },
      { new: true, upsert: true, runValidators: true }
    );
    res.json(pref);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

async function start() {
  try {
    await mongoose.connect(MONGODB_URL, { serverSelectionTimeoutMS: 5000 });
    console.log('Connected to MongoDB via Mongoose');
  } catch (err) {
    console.warn('MongoDB not immediately available:', err.message);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`core-ly Mongoose service listening on http://localhost:${PORT}`);
  });
}

start();
