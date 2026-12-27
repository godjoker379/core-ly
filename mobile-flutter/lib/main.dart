import 'dart:async';
import 'package:flutter/material.dart';
import 'api_service.dart';
import 'models.dart';
import 'themes.dart';

void main() {
  runApp(const CorelyApp());
}

class CorelyApp extends StatefulWidget {
  const CorelyApp({super.key});

  @override
  State<CorelyApp> createState() => _CorelyAppState();
}

class _CorelyAppState extends State<CorelyApp> {
  CorelyTheme _theme = CorelyTheme.light;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'core-ly',
      debugShowCheckedModeBanner: false,
      theme: _theme.toThemeData(),
      home: HomeShell(
        theme: _theme,
        onThemeChanged: (next) => setState(() => _theme = next),
      ),
    );
  }
}

class HomeShell extends StatefulWidget {
  final CorelyTheme theme;
  final ValueChanged<CorelyTheme> onThemeChanged;

  const HomeShell({super.key, required this.theme, required this.onThemeChanged});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  final CorelyApiService _api = CorelyApiService();
  final List<String> _folders = const ['All', 'Pinned', 'Study', 'Personal', 'Work'];

  List<NoteItem> _notes = CorelyApiService.seedNotes();
  String _search = '';
  String _folder = 'All';
  int _tabIndex = 0;

  // Focus timer state
  Timer? _timer;
  int _totalSeconds = 25 * 60;
  int _secondsLeft = 25 * 60;
  String _mode = 'focus';
  bool _running = false;
  int _sessionsToday = 0;
  int _minutesToday = 0;

  @override
  void initState() {
    super.initState();
    _loadNotes();
  }

  Future<void> _loadNotes() async {
    final loaded = await _api.fetchNotes();
    if (mounted) setState(() => _notes = loaded);
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  List<NoteItem> get _filteredNotes {
    final q = _search.trim().toLowerCase();
    final filtered = _notes.where((n) {
      if (_folder == 'Pinned' && !n.pinned) return false;
      if (_folder != 'All' && _folder != 'Pinned' && n.folder != _folder) return false;
      if (q.isEmpty) return true;
      return n.title.toLowerCase().contains(q) ||
          n.body.toLowerCase().contains(q) ||
          n.checklist.any((c) => c.text.toLowerCase().contains(q)) ||
          n.tags.any((t) => t.toLowerCase().contains(q));
    }).toList();
    filtered.sort((a, b) {
      if (a.pinned != b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.compareTo(a.updatedAt);
    });
    return filtered;
  }

  void _createNote() {
    final note = NoteItem(
      id: 'local-${DateTime.now().millisecondsSinceEpoch}',
      title: 'New Todo List',
      folder: ['Study', 'Personal', 'Work'].contains(_folder) ? _folder : 'Personal',
      checklist: [ChecklistItem(id: 'item-1', text: 'First task')],
    );
    setState(() => _notes.insert(0, note));
    _openEditor(note);
  }

  void _openEditor(NoteItem note) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => NoteEditorPage(
          note: note,
          theme: widget.theme,
          onChanged: () => setState(() => note.updatedAt = DateTime.now()),
          onDelete: () {
            setState(() => _notes.removeWhere((n) => n.id == note.id));
            Navigator.of(context).pop();
          },
        ),
      ),
    );
  }

  void _showThemePicker() {
    showModalBottomSheet(
      context: context,
      backgroundColor: widget.theme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Choose Theme', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: widget.theme.text)),
              const SizedBox(height: 16),
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children: CorelyTheme.all.map((t) {
                  final active = t.style == widget.theme.style;
                  return ChoiceChip(
                    label: Text(t.label),
                    selected: active,
                    selectedColor: t.accentSoft,
                    onSelected: (_) {
                      widget.onThemeChanged(t);
                      Navigator.pop(context);
                    },
                  );
                }).toList(),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _selectPreset(String mode, int minutes) {
    _timer?.cancel();
    setState(() {
      _mode = mode;
      _running = false;
      _totalSeconds = minutes * 60;
      _secondsLeft = minutes * 60;
    });
  }

  void _toggleTimer() {
    if (_running) {
      _timer?.cancel();
      setState(() => _running = false);
      return;
    }
    setState(() => _running = true);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_secondsLeft <= 1) {
        t.cancel();
        final mins = (_totalSeconds / 60).round();
        setState(() {
          _running = false;
          _secondsLeft = _totalSeconds;
          _sessionsToday += 1;
          if (_mode == 'focus' || _mode == 'deep') _minutesToday += mins;
        });
        _api.logFocusSession(noteTitle: 'Mobile Study Session', durationMinutes: mins, mode: _mode);
      } else {
        setState(() => _secondsLeft -= 1);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.theme;
    return Scaffold(
      backgroundColor: t.bg,
      appBar: AppBar(
        title: const Text('core-ly', style: TextStyle(fontWeight: FontWeight.bold)),
        actions: [
          IconButton(icon: const Icon(Icons.palette_outlined), onPressed: _showThemePicker),
        ],
      ),
      body: _tabIndex == 0 ? _buildNotesTab(t) : _buildTimerTab(t),
      floatingActionButton: _tabIndex == 0
          ? FloatingActionButton(
              backgroundColor: t.accent,
              foregroundColor: Colors.white,
              onPressed: _createNote,
              child: const Icon(Icons.add),
            )
          : null,
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        backgroundColor: t.surface,
        onDestinationSelected: (i) => setState(() => _tabIndex = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.checklist_rounded), label: 'Notes'),
          NavigationDestination(icon: Icon(Icons.timer_outlined), label: 'Focus'),
        ],
      ),
    );
  }

  Widget _buildNotesTab(CorelyTheme t) {
    final list = _filteredNotes;
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 10),
          child: TextField(
            onChanged: (v) => setState(() => _search = v),
            decoration: InputDecoration(
              hintText: 'Search notes & tasks...',
              prefixIcon: const Icon(Icons.search),
              filled: true,
              fillColor: t.surface,
              contentPadding: const EdgeInsets.symmetric(vertical: 0),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide(color: t.border),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide(color: t.border),
              ),
            ),
          ),
        ),
        SizedBox(
          height: 40,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: _folders.length,
            separatorBuilder: (_, __) => const SizedBox(width: 8),
            itemBuilder: (_, i) {
              final f = _folders[i];
              final active = f == _folder;
              return ChoiceChip(
                label: Text(f),
                selected: active,
                selectedColor: t.accentSoft,
                onSelected: (_) => setState(() => _folder = f),
              );
            },
          ),
        ),
        const SizedBox(height: 8),
        Expanded(
          child: ListView.separated(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 90),
            itemCount: list.length,
            separatorBuilder: (_, __) => const SizedBox(height: 10),
            itemBuilder: (_, i) {
              final note = list[i];
              final done = note.checklist.where((c) => c.done).length;
              return InkWell(
                borderRadius: BorderRadius.circular(18),
                onTap: () => _openEditor(note),
                child: Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: t.surface,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: t.border),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              note.title,
                              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: t.text),
                            ),
                          ),
                          if (note.pinned) Icon(Icons.push_pin, size: 16, color: t.accent),
                        ],
                      ),
                      if (note.body.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(note.body, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: t.muted, fontSize: 13)),
                      ],
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Text(note.folder, style: TextStyle(color: t.muted, fontSize: 12)),
                          const Spacer(),
                          Text('$done/${note.checklist.length} done', style: TextStyle(color: t.accent, fontWeight: FontWeight.w600, fontSize: 12)),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildTimerTab(CorelyTheme t) {
    final mins = (_secondsLeft ~/ 60).toString().padLeft(2, '0');
    final secs = (_secondsLeft % 60).toString().padLeft(2, '0');
    final progress = _totalSeconds > 0 ? 1 - (_secondsLeft / _totalSeconds) : 0.0;

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Wrap(
            spacing: 8,
            children: [
              ChoiceChip(label: const Text('Focus 25m'), selected: _mode == 'focus', onSelected: (_) => _selectPreset('focus', 25)),
              ChoiceChip(label: const Text('Deep 50m'), selected: _mode == 'deep', onSelected: (_) => _selectPreset('deep', 50)),
              ChoiceChip(label: const Text('Break 5m'), selected: _mode == 'short_break', onSelected: (_) => _selectPreset('short_break', 5)),
            ],
          ),
          const SizedBox(height: 36),
          SizedBox(
            width: 220,
            height: 220,
            child: Stack(
              alignment: Alignment.center,
              children: [
                SizedBox(
                  width: 220,
                  height: 220,
                  child: CircularProgressIndicator(
                    value: progress,
                    strokeWidth: 10,
                    backgroundColor: t.border,
                    color: t.accent,
                  ),
                ),
                Text('$mins:$secs', style: TextStyle(fontSize: 48, fontWeight: FontWeight.bold, color: t.text)),
              ],
            ),
          ),
          const SizedBox(height: 36),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              OutlinedButton.icon(
                onPressed: () {
                  _timer?.cancel();
                  setState(() {
                    _running = false;
                    _secondsLeft = _totalSeconds;
                  });
                },
                icon: const Icon(Icons.refresh),
                label: const Text('Reset'),
              ),
              const SizedBox(width: 14),
              FilledButton.icon(
                style: FilledButton.styleFrom(backgroundColor: t.accent),
                onPressed: _toggleTimer,
                icon: Icon(_running ? Icons.pause : Icons.play_arrow),
                label: Text(_running ? 'Pause' : 'Start Focus'),
              ),
            ],
          ),
          const SizedBox(height: 28),
          Text('$_minutesToday min studied today • $_sessionsToday sessions', style: TextStyle(color: t.muted)),
        ],
      ),
    );
  }
}

class NoteEditorPage extends StatefulWidget {
  final NoteItem note;
  final CorelyTheme theme;
  final VoidCallback onChanged;
  final VoidCallback onDelete;

  const NoteEditorPage({
    super.key,
    required this.note,
    required this.theme,
    required this.onChanged,
    required this.onDelete,
  });

  @override
  State<NoteEditorPage> createState() => _NoteEditorPageState();
}

class _NoteEditorPageState extends State<NoteEditorPage> {
  late final TextEditingController _titleCtrl;
  late final TextEditingController _bodyCtrl;
  final TextEditingController _taskCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _titleCtrl = TextEditingController(text: widget.note.title);
    _bodyCtrl = TextEditingController(text: widget.note.body);
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _bodyCtrl.dispose();
    _taskCtrl.dispose();
    super.dispose();
  }

  void _addTask() {
    final text = _taskCtrl.text.trim();
    if (text.isEmpty) return;
    setState(() {
      widget.note.checklist.add(
        ChecklistItem(id: 'c-${DateTime.now().millisecondsSinceEpoch}', text: text),
      );
      _taskCtrl.clear();
    });
    widget.onChanged();
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.theme;
    return Scaffold(
      backgroundColor: t.bg,
      appBar: AppBar(
        actions: [
          IconButton(
            icon: Icon(widget.note.pinned ? Icons.push_pin : Icons.push_pin_outlined, color: widget.note.pinned ? t.accent : t.muted),
            onPressed: () {
              setState(() => widget.note.pinned = !widget.note.pinned);
              widget.onChanged();
            },
          ),
          IconButton(icon: const Icon(Icons.delete_outline, color: Colors.redAccent), onPressed: widget.onDelete),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          TextField(
            controller: _titleCtrl,
            style: TextStyle(fontSize: 26, fontWeight: FontWeight.bold, color: t.text),
            decoration: const InputDecoration(border: InputBorder.none, hintText: 'Title'),
            onChanged: (v) {
              widget.note.title = v;
              widget.onChanged();
            },
          ),
          TextField(
            controller: _bodyCtrl,
            maxLines: 3,
            style: TextStyle(color: t.muted),
            decoration: const InputDecoration(border: InputBorder.none, hintText: 'Write a quick note...'),
            onChanged: (v) {
              widget.note.body = v;
              widget.onChanged();
            },
          ),
          const Divider(),
          ...widget.note.checklist.map((item) => CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                activeColor: t.accent,
                value: item.done,
                title: Text(
                  item.text,
                  style: TextStyle(
                    decoration: item.done ? TextDecoration.lineThrough : null,
                    color: item.done ? t.muted : t.text,
                  ),
                ),
                onChanged: (val) {
                  setState(() => item.done = val ?? false);
                  widget.onChanged();
                },
                secondary: IconButton(
                  icon: const Icon(Icons.close, size: 18),
                  onPressed: () {
                    setState(() => widget.note.checklist.remove(item));
                    widget.onChanged();
                  },
                ),
              )),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _taskCtrl,
                  decoration: const InputDecoration(hintText: 'Add a todo item...'),
                  onSubmitted: (_) => _addTask(),
                ),
              ),
              IconButton(icon: Icon(Icons.add_circle, color: t.accent), onPressed: _addTask),
            ],
          ),
        ],
      ),
    );
  }
}
