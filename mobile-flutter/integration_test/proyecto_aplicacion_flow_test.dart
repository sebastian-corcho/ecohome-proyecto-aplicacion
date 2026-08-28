import 'package:integration_test/integration_test.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:ecohome_mobile/main.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('Proyecto de Aplicación: login, productos, contador y chat', (
    tester,
  ) async {
    final productName =
        'Android Unidad 3 ${DateTime.now().millisecondsSinceEpoch}';
    final chatMessage = 'Android chat ${DateTime.now().millisecondsSinceEpoch}';

    await tester.pumpWidget(const EcoHomeApp());
    await tester.pumpAndSettle();
    expect(find.text('Entrar'), findsOneWidget);

    await tester.tap(find.text('Entrar'));
    await _pumpUntil(tester, () => find.text('Catálogo').evaluate().isNotEmpty);
    expect(find.text('Productos'), findsWidgets);

    await _pumpUntil(
      tester,
      () => find
          .byWidgetPredicate(
            (widget) =>
                widget is Text && (widget.data ?? '').startsWith('ventas ('),
          )
          .evaluate()
          .isNotEmpty,
    );
    await _pumpUntil(
      tester,
      () => find.textContaining('Creado por ').evaluate().isNotEmpty,
    );
    final countBefore = _readProductCount(tester);

    final productFields = find.byType(TextField);
    await tester.enterText(productFields.at(0), productName);
    await tester.enterText(productFields.at(1), '8750');
    await tester.tap(find.text('Guardar producto'));
    await _pumpUntil(
      tester,
      () =>
          find
              .byWidgetPredicate(
                (widget) => widget is Text && widget.data == productName,
              )
              .evaluate()
              .isNotEmpty &&
          find.textContaining('Creado por ventas').evaluate().isNotEmpty,
    );

    final countAfter = _readProductCount(tester);
    expect(countAfter, countBefore + 1);
    expect(find.textContaining('Creado por ventas'), findsWidgets);

    await tester.tap(find.text('Chat').last);
    await _pumpUntil(
      tester,
      () => find.text('Chat interno').evaluate().isNotEmpty,
    );
    final chatField = find.byWidgetPredicate(
      (widget) =>
          widget is TextField &&
          widget.decoration?.hintText == 'Escribe un mensaje',
    );
    await tester.enterText(chatField, chatMessage);
    await tester.tap(find.byTooltip('Enviar mensaje'));
    await _pumpUntil(
      tester,
      () => find.text(chatMessage).evaluate().isNotEmpty,
    );
  });
}

Future<void> _pumpUntil(
  WidgetTester tester,
  bool Function() condition, {
  Duration timeout = const Duration(seconds: 25),
}) async {
  final deadline = DateTime.now().add(timeout);
  while (!condition() && DateTime.now().isBefore(deadline)) {
    await tester.pump(const Duration(milliseconds: 250));
  }
  expect(condition(), isTrue);
}

int _readProductCount(WidgetTester tester) {
  final countText = tester.widget<Text>(
    find.byWidgetPredicate(
      (widget) => widget is Text && (widget.data ?? '').startsWith('ventas ('),
    ),
  );
  final match = RegExp(r'ventas \((\d+)\)').firstMatch(countText.data!);
  if (match == null) throw StateError('No se encontró Nombre (N)');
  return int.parse(match.group(1)!);
}
