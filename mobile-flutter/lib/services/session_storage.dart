import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

class SessionStorage {
  static const _tokenKey = 'ecohome.jwt';
  static const _userKey = 'ecohome.user';

  Future<Map<String, dynamic>?> readSession() async {
    final preferences = await SharedPreferences.getInstance();
    final token = preferences.getString(_tokenKey);
    final rawUser = preferences.getString(_userKey);
    if (token == null || rawUser == null) return null;
    try {
      return {'token': token, 'user': jsonDecode(rawUser)};
    } catch (_) {
      await clear();
      return null;
    }
  }

  Future<void> saveSession(Map<String, dynamic> session) async {
    final preferences = await SharedPreferences.getInstance();
    await preferences.setString(_tokenKey, session['token'] as String);
    await preferences.setString(_userKey, jsonEncode(session['user']));
  }

  Future<void> clear() async {
    final preferences = await SharedPreferences.getInstance();
    await preferences.remove(_tokenKey);
    await preferences.remove(_userKey);
  }
}
