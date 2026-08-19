import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kaikei_client/api/download.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';
import 'package:kaikei_client/widgets/data_grid.dart';

class ReportsPage extends ConsumerStatefulWidget {
  const ReportsPage({super.key});

  @override
  ConsumerState<ReportsPage> createState() => _ReportsPageState();
}

class _ReportsPageState extends ConsumerState<ReportsPage> {
  String tab = 'trial';
  dynamic data;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  String get path => switch (tab) {
        'trial' => '/reports/trial-balance',
        'income' => '/reports/income-statement',
        'position' => '/reports/financial-position',
        'cash' => '/reports/cash-flow',
        'equity' => '/reports/equity-changes',
        'notes' => '/reports/notes',
        _ => '/reports/expense-summary',
      };

  Future<void> _load() async {
    try {
      final res = await ref.read(dioProvider).get<dynamic>(path);
      setState(() {
        data = res.data;
        error = null;
      });
    } catch (err) {
      setState(() => error = '$err');
    }
  }

  Future<void> _excel() async {
    try {
      final saved = await downloadFile(
        ref.read(dioProvider),
        '/reports/export.xlsx',
        'kaikei-reports.xlsx',
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(saved)));
      }
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$err')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(Mn.reports, style: Theme.of(context).textTheme.headlineSmall),
              const Spacer(),
              OutlinedButton(onPressed: _excel, child: const Text(Mn.excel)),
            ],
          ),
          Wrap(
            spacing: 8,
            children: [
              for (final item in [
                ('trial', 'Гүйлгээ баланс'),
                ('income', 'Орлогын тайлан'),
                ('position', 'Санхүүгийн байдал'),
                ('cash', 'Мөнгөн гүйлгээ'),
                ('equity', 'Өмчийн өөрчлөлт'),
                ('expense', 'Зардлын тайлан'),
                ('notes', Mn.notes),
              ])
                ChoiceChip(
                  label: Text(item.$2),
                  selected: tab == item.$1,
                  onSelected: (_) {
                    setState(() => tab = item.$1);
                    _load();
                  },
                ),
            ],
          ),
          const SizedBox(height: 12),
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
          Expanded(child: SingleChildScrollView(child: _body())),
        ],
      ),
    );
  }

  Widget _body() {
    if (data == null) {
      return const Text('...');
    }
    if (data is List) {
      return DataGrid(rows: DataGrid.mapsOf(data));
    }
    if (data is Map) {
      final map = Map<String, dynamic>.from(data as Map);
      if (tab == 'notes') {
        final policies = DataGrid.mapsOf(map['policies']);
        final position = DataGrid.mapsOf(map['position']);
        final income = DataGrid.mapsOf(map['income']);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (final policy in policies)
              Card(
                child: ListTile(
                  title: Text('${policy['titleMn']}'),
                  subtitle: Text('${policy['textMn']}'),
                ),
              ),
            const SizedBox(height: 12),
            Text('Санхүүгийн байдал', style: Theme.of(context).textTheme.titleMedium),
            DataGrid(rows: position, columns: const ['lineKey', 'labelMn', 'amount']),
            const SizedBox(height: 12),
            Text('Орлого', style: Theme.of(context).textTheme.titleMedium),
            DataGrid(rows: income, columns: const ['lineKey', 'labelMn', 'amount']),
          ],
        );
      }
      final lines = DataGrid.mapsOf(map['lines'] ?? map['mapped']);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          KeyValueTable(data: map),
          if (lines.isNotEmpty) ...[
            const SizedBox(height: 12),
            DataGrid(
              rows: lines,
              columns: lines.first.containsKey('labelMn')
                  ? const ['lineKey', 'labelMn', 'amount']
                  : null,
            ),
          ],
        ],
      );
    }
    return SelectableText('$data');
  }
}
