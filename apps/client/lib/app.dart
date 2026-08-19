import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/features/accounts/accounts_page.dart';
import 'package:kaikei_client/features/costing/costing_page.dart';
import 'package:kaikei_client/features/dashboard/dashboard_page.dart';
import 'package:kaikei_client/features/hr/hr_page.dart';
import 'package:kaikei_client/features/journal/journal_editor_page.dart';
import 'package:kaikei_client/features/journal/journal_list_page.dart';
import 'package:kaikei_client/features/login/login_page.dart';
import 'package:kaikei_client/features/pos/fnb_pos_page.dart';
import 'package:kaikei_client/features/pos/retail_pos_page.dart';
import 'package:kaikei_client/features/reports/reports_page.dart';
import 'package:kaikei_client/features/settings/settings_page.dart';
import 'package:kaikei_client/features/subledgers/subledgers_page.dart';
import 'package:kaikei_client/l10n/mn.dart';
import 'package:kaikei_client/shell/app_shell.dart';
import 'package:kaikei_client/theme.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier<int>(0);
  ref.listen(sessionProvider, (_, __) => refresh.value++);
  final router = GoRouter(
    initialLocation: '/login',
    refreshListenable: refresh,
    redirect: (context, state) {
      final loggedIn = ref.read(sessionProvider) != null;
      final loggingIn = state.uri.path == '/login';
      if (!loggedIn && !loggingIn) {
        return '/login';
      }
      if (loggedIn && loggingIn) {
        return '/';
      }
      return null;
    },
    routes: [
      GoRoute(path: '/login', builder: (context, state) => const LoginPage()),
      ShellRoute(
        builder: (context, state, child) => AppShell(child: child),
        routes: [
          GoRoute(path: '/', builder: (context, state) => const DashboardPage()),
          GoRoute(path: '/journals', builder: (context, state) => const JournalListPage()),
          GoRoute(
            path: '/journals/new',
            builder: (context, state) => const JournalEditorPage(),
          ),
          GoRoute(
            path: '/journals/:id',
            builder: (context, state) => JournalEditorPage(
              journalId: state.pathParameters['id'],
            ),
          ),
          GoRoute(path: '/accounts', builder: (context, state) => const AccountsPage()),
          GoRoute(path: '/reports', builder: (context, state) => const ReportsPage()),
          GoRoute(path: '/subledgers', builder: (context, state) => const SubledgersPage()),
          GoRoute(path: '/hr', builder: (context, state) => const HrPage()),
          GoRoute(path: '/pos', builder: (context, state) => const RetailPosPage()),
          GoRoute(path: '/fnb', builder: (context, state) => const FnbPosPage()),
          GoRoute(path: '/costing', builder: (context, state) => const CostingPage()),
          GoRoute(path: '/settings', builder: (context, state) => const SettingsPage()),
        ],
      ),
    ],
  );
  ref.onDispose(() {
    router.dispose();
    refresh.dispose();
  });
  return router;
});

class KaikeiApp extends ConsumerWidget {
  const KaikeiApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    return MaterialApp.router(
      title: Mn.app,
      theme: kaikeiTheme(),
      routerConfig: router,
    );
  }
}
