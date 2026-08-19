import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kaikei_client/app.dart';
import 'package:kaikei_client/l10n/mn.dart';

void main() {
  testWidgets('login screen renders', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: KaikeiApp()));
    await tester.pump();
    expect(find.text(Mn.login), findsWidgets);
    expect(find.text(Mn.app), findsOneWidget);
  });
}
