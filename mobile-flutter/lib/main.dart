import 'package:flutter/material.dart';

import 'screens/home_screen.dart';
import 'screens/login_screen.dart';
import 'services/api_service.dart';
import 'services/session_storage.dart';

const apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://localhost:3000',
);

void main() => runApp(const EcoHomeApp());

class EcoHomeApp extends StatelessWidget {
  const EcoHomeApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'EcoHome Store',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(
        seedColor: const Color(0xff1d6b4b),
        brightness: Brightness.light,
      ),
      useMaterial3: true,
      scaffoldBackgroundColor: const Color(0xfff7faf5),
      inputDecorationTheme: const InputDecorationTheme(
        border: OutlineInputBorder(),
        filled: true,
        fillColor: Colors.white,
      ),
    ),
    darkTheme: ThemeData(
      colorScheme: ColorScheme.fromSeed(
        seedColor: const Color(0xff78d6a4),
        brightness: Brightness.dark,
      ),
      useMaterial3: true,
      inputDecorationTheme: const InputDecorationTheme(
        border: OutlineInputBorder(),
      ),
    ),
    themeMode: ThemeMode.system,
    home: const AuthGate(),
  );
}

class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  final ApiService _api = ApiService(apiBaseUrl);
  final SessionStorage _storage = SessionStorage();
  Map<String, dynamic>? _session;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _restoreSession();
  }

  Future<void> _restoreSession() async {
    var session = await _storage.readSession();
    if (session != null) {
      try {
        final currentUser = await _api.me(session['token'] as String);
        session = {...session, 'user': currentUser['user']};
        await _storage.saveSession(session);
      } catch (_) {
        await _storage.clear();
        session = null;
      }
    }
    if (!mounted) return;
    setState(() {
      _session = session;
      _loading = false;
    });
  }

  Future<void> _loggedIn(Map<String, dynamic> session) async {
    await _storage.saveSession(session);
    if (mounted) setState(() => _session = session);
  }

  Future<void> _logout() async {
    await _storage.clear();
    if (mounted) setState(() => _session = null);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (_session == null) return LoginScreen(api: _api, onLoggedIn: _loggedIn);
    return HomeScreen(
      api: _api,
      token: _session!['token'] as String,
      user: Map<String, dynamic>.from(_session!['user'] as Map),
      onLogout: _logout,
    );
  }
}
