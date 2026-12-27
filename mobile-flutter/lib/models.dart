class ChecklistItem {
  String id;
  String text;
  bool done;

  ChecklistItem({required this.id, required this.text, this.done = false});

  factory ChecklistItem.fromJson(Map<String, dynamic> json) => ChecklistItem(
        id: json['id']?.toString() ?? '',
        text: json['text']?.toString() ?? '',
        done: json['done'] == true,
      );

  Map<String, dynamic> toJson() => {'id': id, 'text': text, 'done': done};
}

class NoteItem {
  String id;
  String title;
  String body;
  String folder;
  bool pinned;
  String priority;
  List<String> tags;
  List<ChecklistItem> checklist;
  DateTime updatedAt;

  NoteItem({
    required this.id,
    required this.title,
    this.body = '',
    this.folder = 'Personal',
    this.pinned = false,
    this.priority = 'medium',
    this.tags = const [],
    List<ChecklistItem>? checklist,
    DateTime? updatedAt,
  })  : checklist = checklist ?? [],
        updatedAt = updatedAt ?? DateTime.now();

  factory NoteItem.fromJson(Map<String, dynamic> json) => NoteItem(
        id: json['id']?.toString() ?? '',
        title: json['title']?.toString() ?? 'Untitled Note',
        body: json['body']?.toString() ?? '',
        folder: json['folder']?.toString() ?? 'Personal',
        pinned: json['pinned'] == true,
        priority: json['priority']?.toString() ?? 'medium',
        tags: (json['tags'] as List?)?.map((e) => e.toString()).toList() ?? [],
        checklist: (json['checklist'] as List?)
                ?.map((e) => ChecklistItem.fromJson(e as Map<String, dynamic>))
                .toList() ??
            [],
        updatedAt: DateTime.tryParse(json['updatedAt']?.toString() ?? '') ?? DateTime.now(),
      );

  Map<String, dynamic> toJson() => {
        'title': title,
        'body': body,
        'folder': folder,
        'pinned': pinned,
        'priority': priority,
        'tags': tags,
        'checklist': checklist.map((c) => c.toJson()).toList(),
      };
}
