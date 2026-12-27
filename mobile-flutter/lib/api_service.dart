import 'dart:convert';
import 'package:http/http.dart' as http;
import 'models.dart';

class CorelyApiService {
  // Use 10.0.2.2 for Android emulator, localhost for iOS simulator/desktop/web.
  final String baseUrl;

  CorelyApiService({this.baseUrl = 'http://localhost:8000/api'});

  Future<List<NoteItem>> fetchNotes() async {
    try {
      final res = await http
          .get(Uri.parse('$baseUrl/notes'))
          .timeout(const Duration(seconds: 3));
      if (res.statusCode == 200) {
        final List data = jsonDecode(res.body) as List;
        return data.map((e) => NoteItem.fromJson(e as Map<String, dynamic>)).toList();
      }
    } catch (_) {
      // Fallback to local seed notes when offline
    }
    return seedNotes();
  }

  Future<void> logFocusSession({
    required String noteTitle,
    required int durationMinutes,
    required String mode,
  }) async {
    try {
      await http
          .post(
            Uri.parse('$baseUrl/focus/sessions'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({
              'noteTitle': noteTitle,
              'durationMinutes': durationMinutes,
              'mode': mode,
            }),
          )
          .timeout(const Duration(seconds: 3));
    } catch (_) {
      // Ignore offline sync errors
    }
  }

  static List<NoteItem> seedNotes() => [
        NoteItem(
          id: 'seed-1',
          title: 'Study Plan — Finals Week',
          body: 'Keep phone on Do Not Disturb and run 25-minute focus blocks.',
          folder: 'Study',
          pinned: true,
          priority: 'high',
          tags: ['study', 'exams'],
          checklist: [
            ChecklistItem(id: 'c1', text: 'Review Data Structures chapter 4', done: true),
            ChecklistItem(id: 'c2', text: 'Practice 5 SQL join problems', done: false),
            ChecklistItem(id: 'c3', text: 'Summarize OS notes', done: false),
          ],
        ),
        NoteItem(
          id: 'seed-2',
          title: 'Daily Todo List',
          body: 'Small consistent steps beat cramming.',
          folder: 'Personal',
          pinned: true,
          priority: 'medium',
          tags: ['daily'],
          checklist: [
            ChecklistItem(id: 'c4', text: 'Morning stretch', done: true),
            ChecklistItem(id: 'c5', text: 'Read 20 pages before sleep', done: false),
          ],
        ),
      ];
}
