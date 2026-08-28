import 'dart:convert';

import 'package:http/http.dart' as http;

class ApiException implements Exception {
  const ApiException(this.message);
  final String message;
  @override
  String toString() => message;
}

class ApiService {
  ApiService(this.baseUrl);
  final String baseUrl;

  Future<Map<String, dynamic>> _request(
    String path, {
    String? token,
    String method = 'GET',
    Map<String, dynamic>? body,
  }) async {
    final headers = <String, String>{'content-type': 'application/json'};
    if (token != null) headers['authorization'] = 'Bearer $token';
    final uri = Uri.parse('$baseUrl$path');
    final encodedBody = body == null ? null : jsonEncode(body);
    final response = switch (method) {
      'POST' => await http.post(uri, headers: headers, body: encodedBody),
      'PUT' => await http.put(uri, headers: headers, body: encodedBody),
      'PATCH' => await http.patch(uri, headers: headers, body: encodedBody),
      'DELETE' => await http.delete(uri, headers: headers),
      _ => await http.get(uri, headers: headers),
    };
    final decoded = response.body.isEmpty
        ? <String, dynamic>{}
        : Map<String, dynamic>.from(jsonDecode(response.body) as Map);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        decoded['error'] as String? ?? 'Error HTTP ${response.statusCode}',
      );
    }
    return decoded;
  }

  Future<Map<String, dynamic>> login(String username, String password) =>
      _request(
        '/api/auth/login',
        method: 'POST',
        body: {'username': username, 'password': password},
      );

  Future<Map<String, dynamic>> signup(String username, String password) =>
      _request(
        '/api/auth/signup',
        method: 'POST',
        body: {'username': username, 'password': password},
      );

  Future<Map<String, dynamic>> me(String token) =>
      _request('/api/auth/me', token: token);

  Future<List<Map<String, dynamic>>> getProducts(String token) async {
    final body = await _request('/api/products', token: token);
    return List<Map<String, dynamic>>.from(
      (body['products'] as List).map(
        (item) => Map<String, dynamic>.from(item as Map),
      ),
    );
  }

  Future<Map<String, dynamic>> getMyStats(String token) =>
      _request('/api/users/me/stats', token: token);

  Future<Map<String, dynamic>> createProduct(
    String token,
    String name,
    String price,
  ) async {
    final body = await _request(
      '/api/products',
      token: token,
      method: 'POST',
      body: {'name': name, 'price': price},
    );
    return Map<String, dynamic>.from(body['product'] as Map);
  }

  Future<Map<String, dynamic>> updateProduct(
    String token,
    int id,
    String name,
    String price,
  ) async {
    final body = await _request(
      '/api/products/$id',
      token: token,
      method: 'PUT',
      body: {'name': name, 'price': price},
    );
    return Map<String, dynamic>.from(body['product'] as Map);
  }

  Future<void> deleteProduct(String token, int id) => _request(
    '/api/products/$id',
    token: token,
    method: 'DELETE',
  ).then((_) {});
}
