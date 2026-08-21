import 'package:flutter_test/flutter_test.dart';

import 'package:flutter/material.dart';

import 'package:ecohome_mobile/screens/login_screen.dart';
import 'package:ecohome_mobile/services/api_service.dart';

void main() {
  testWidgets('muestra el login de EcoHome', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: LoginScreen(
          api: ApiService('http://localhost:3000'),
          onLoggedIn: (_) async {},
        ),
      ),
    );
    expect(find.text('EcoHome Store'), findsOneWidget);
    expect(find.text('Entrar'), findsOneWidget);
  });
}
