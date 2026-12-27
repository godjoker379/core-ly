import 'package:flutter/material.dart';

enum AppThemeStyle { light, dark, sepia, sage }

class CorelyTheme {
  final AppThemeStyle style;
  final String label;
  final Color bg;
  final Color surface;
  final Color border;
  final Color text;
  final Color muted;
  final Color accent;
  final Color accentSoft;
  final Brightness brightness;

  const CorelyTheme({
    required this.style,
    required this.label,
    required this.bg,
    required this.surface,
    required this.border,
    required this.text,
    required this.muted,
    required this.accent,
    required this.accentSoft,
    required this.brightness,
  });

  static const light = CorelyTheme(
    style: AppThemeStyle.light,
    label: 'Paper',
    bg: Color(0xFFF6F4EF),
    surface: Color(0xFFFFFFFF),
    border: Color(0xFFE2DDD2),
    text: Color(0xFF1C1917),
    muted: Color(0xFF6B645C),
    accent: Color(0xFFD99B00),
    accentSoft: Color(0xFFFEF3C7),
    brightness: Brightness.light,
  );

  static const dark = CorelyTheme(
    style: AppThemeStyle.dark,
    label: 'OLED',
    bg: Color(0xFF0D0D0F),
    surface: Color(0xFF1E1E24),
    border: Color(0xFF2E2E38),
    text: Color(0xFFF4F4F5),
    muted: Color(0xFF9CA3AF),
    accent: Color(0xFFF5B82E),
    accentSoft: Color(0xFF332914),
    brightness: Brightness.dark,
  );

  static const sepia = CorelyTheme(
    style: AppThemeStyle.sepia,
    label: 'Sepia',
    bg: Color(0xFFF2E7D3),
    surface: Color(0xFFFAF4E8),
    border: Color(0xFFD8C7A9),
    text: Color(0xFF3B2F21),
    muted: Color(0xFF76614A),
    accent: Color(0xFFB45309),
    accentSoft: Color(0xFFFDE6C4),
    brightness: Brightness.light,
  );

  static const sage = CorelyTheme(
    style: AppThemeStyle.sage,
    label: 'Sage',
    bg: Color(0xFFEDF3EE),
    surface: Color(0xFFF9FCF9),
    border: Color(0xFFCDDBCE),
    text: Color(0xFF1A2E22),
    muted: Color(0xFF55705F),
    accent: Color(0xFF2E7D5B),
    accentSoft: Color(0xFFD1FAE5),
    brightness: Brightness.light,
  );

  static const all = [light, dark, sepia, sage];

  ThemeData toThemeData() {
    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      scaffoldBackgroundColor: bg,
      colorScheme: ColorScheme.fromSeed(
        seedColor: accent,
        brightness: brightness,
        surface: surface,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: bg,
        foregroundColor: text,
        elevation: 0,
        scrolledUnderElevation: 0,
      ),
    );
  }
}
