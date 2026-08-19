import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';

class AppShell extends ConsumerWidget {
  const AppShell({super.key, required this.child});

  final Widget child;

  static const destinations = [
    ('/', Icons.dashboard_outlined, Mn.dashboard),
    ('/journals', Icons.menu_book_outlined, Mn.journal),
    ('/accounts', Icons.account_tree_outlined, Mn.accounts),
    ('/reports', Icons.assessment_outlined, Mn.reports),
    ('/subledgers', Icons.layers_outlined, Mn.subledgers),
    ('/hr', Icons.badge_outlined, Mn.payroll),
    ('/pos', Icons.point_of_sale_outlined, Mn.retailPos),
    ('/fnb', Icons.restaurant_outlined, Mn.fnbPos),
    ('/costing', Icons.precision_manufacturing_outlined, Mn.costing),
    ('/settings', Icons.settings_outlined, Mn.settings),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(sessionProvider);
    final location = GoRouterState.of(context).uri.path;
    final selected = destinations
        .indexWhere(
          (d) => d.$1 == '/'
              ? location == '/'
              : location == d.$1 || location.startsWith('${d.$1}/'),
        )
        .clamp(0, destinations.length - 1);
    final wide = MediaQuery.sizeOf(context).width >= 900;

    final nav = SizedBox(
      width: wide ? 188 : 72,
      child: ListView(
        padding: const EdgeInsets.symmetric(vertical: 8),
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 16),
            child: Text(Mn.app, style: Theme.of(context).textTheme.titleLarge),
          ),
          for (var i = 0; i < destinations.length; i++)
            wide
                ? ListTile(
                    selected: i == selected,
                    leading: Icon(destinations[i].$2),
                    title: Text(destinations[i].$3),
                    onTap: () => context.go(destinations[i].$1),
                  )
                : IconButton(
                    isSelected: i == selected,
                    tooltip: destinations[i].$3,
                    onPressed: () => context.go(destinations[i].$1),
                    icon: Icon(destinations[i].$2),
                  ),
        ],
      ),
    );

    return Scaffold(
      appBar: AppBar(
        title: Text(session?.user['organizationName']?.toString() ?? Mn.app),
        actions: [
          Text(session?.user['name']?.toString() ?? ''),
          TextButton(
            onPressed: () {
              ref.read(sessionProvider.notifier).state = null;
              context.go('/login');
            },
            child: const Text(Mn.logout),
          ),
        ],
      ),
      body: Row(
        children: [
          nav,
          const VerticalDivider(width: 1),
          Expanded(child: child),
        ],
      ),
    );
  }
}
