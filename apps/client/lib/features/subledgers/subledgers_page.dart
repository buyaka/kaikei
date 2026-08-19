import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';
import 'package:kaikei_client/widgets/data_grid.dart';

class SubledgersPage extends ConsumerStatefulWidget {
  const SubledgersPage({super.key});

  @override
  ConsumerState<SubledgersPage> createState() => _SubledgersPageState();
}

class _SubledgersPageState extends ConsumerState<SubledgersPage> {
  String tab = 'ar-ap';
  dynamic data;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await ref.read(dioProvider).get<dynamic>('/subledgers/$tab');
      setState(() {
        data = res.data;
        error = null;
      });
    } catch (err) {
      setState(() => error = '$err');
    }
  }

  @override
  Widget build(BuildContext context) {
    final rows = DataGrid.mapsOf(data).map((row) {
      if (tab == 'fixed-assets') {
        final account = row['account'] is Map ? Map<String, dynamic>.from(row['account'] as Map) : {};
        return {
          'code': row['code'],
          'name': row['name'],
          'account': '${account['code'] ?? ''} ${account['nameMn'] ?? ''}',
          'acquisitionCost': row['acquisitionCost'],
          'accumulatedDep': row['accumulatedDep'],
          'usefulLifeMonths': row['usefulLifeMonths'],
        };
      }
      return row;
    }).toList();

    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(Mn.subledgers, style: Theme.of(context).textTheme.headlineSmall),
          Wrap(
            spacing: 8,
            children: [
              for (final item in [
                ('ar-ap', 'Өглөг авлага'),
                ('inventory', 'Бараа материал'),
                ('fixed-assets', 'Үндсэн хөрөнгө'),
                ('payroll', 'Цалин'),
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
          Expanded(child: DataGrid(rows: rows)),
        ],
      ),
    );
  }
}
