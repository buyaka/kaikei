import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:kaikei_client/api/download.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';
import 'package:kaikei_client/widgets/data_grid.dart';

const _journalTypes = [
  ('', 'Бүх төрөл'),
  ('GENERAL', 'Ерөнхий'),
  ('CASH', 'Мөнгөн хөрөнгө'),
  ('INVENTORY', 'Бараа материал'),
  ('FIXED_ASSET', 'Үндсэн хөрөнгө'),
  ('SALES', 'Борлуулалт'),
  ('PAYROLL', 'Цалин'),
  ('DEPRECIATION', 'Элэгдэл'),
  ('PRODUCTION', 'Үйлдвэрлэл'),
  ('POS', 'POS'),
];

class JournalListPage extends ConsumerStatefulWidget {
  const JournalListPage({super.key});

  @override
  ConsumerState<JournalListPage> createState() => _JournalListPageState();
}

class _JournalListPageState extends ConsumerState<JournalListPage> {
  final search = TextEditingController();
  String type = '';
  List<Map<String, dynamic>> rows = [];
  String? error;
  bool loading = true;

  @override
  void initState() {
    super.initState();
    reload();
  }

  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  Future<void> reload() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final response = await ref.read(dioProvider).get<List<dynamic>>(
        '/journals',
        queryParameters: {
          if (search.text.trim().isNotEmpty) 'q': search.text.trim(),
          if (type.isNotEmpty) 'type': type,
        },
      );
      setState(() {
        rows = DataGrid.mapsOf(response.data);
        loading = false;
      });
    } on DioException catch (err) {
      setState(() {
        error = err.message;
        loading = false;
      });
    }
  }

  Future<void> _export({required bool print}) async {
    try {
      final saved = await downloadFile(
        ref.read(dioProvider),
        print ? '/journals/print' : '/journals/export.xlsx',
        print ? 'kaikei-journals.html' : 'kaikei-journals.xlsx',
        query: {
          if (search.text.trim().isNotEmpty) 'q': search.text.trim(),
          if (type.isNotEmpty) 'type': type,
        },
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

  Future<void> _delete(String id) async {
    await ref.read(dioProvider).delete('/journals/$id');
    await reload();
  }

  Future<void> _void(String id) async {
    await ref.read(dioProvider).post('/journals/$id/void');
    await reload();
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
              Text(Mn.journal, style: Theme.of(context).textTheme.headlineSmall),
              const Spacer(),
              FilledButton.icon(
                onPressed: () => context.go('/journals/new'),
                icon: const Icon(Icons.add),
                label: const Text(Mn.create),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              SizedBox(
                width: 220,
                child: TextField(
                  controller: search,
                  decoration: const InputDecoration(
                    labelText: Mn.search,
                    prefixIcon: Icon(Icons.search),
                  ),
                  onSubmitted: (_) => reload(),
                ),
              ),
              SizedBox(
                width: 200,
                child: DropdownButtonFormField<String>(
                  value: type,
                  items: [
                    for (final item in _journalTypes)
                      DropdownMenuItem(value: item.$1, child: Text(item.$2)),
                  ],
                  onChanged: (value) {
                    setState(() => type = value ?? '');
                    reload();
                  },
                  decoration: const InputDecoration(labelText: 'Төрөл'),
                ),
              ),
              OutlinedButton(onPressed: reload, child: const Text('Шүүх')),
              OutlinedButton(onPressed: () => _export(print: false), child: const Text(Mn.excel)),
              OutlinedButton(onPressed: () => _export(print: true), child: const Text(Mn.print)),
            ],
          ),
          if (loading) const LinearProgressIndicator(),
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
          const SizedBox(height: 8),
          Expanded(
            child: DataGrid(
              rows: [
                for (final row in rows)
                  {
                    'number': row['number'],
                    'date': '${row['date']}'.split('T').first,
                    'type': row['type'],
                    'status': row['status'],
                    'description': row['description'],
                    'id': row['id'],
                  },
              ],
              columns: const ['number', 'date', 'type', 'status', 'description'],
              onRowTap: (row) {
                if (row['status'] == 'DRAFT') {
                  context.go('/journals/${row['id']}');
                }
              },
              actions: (row) {
                final draft = row['status'] == 'DRAFT';
                final posted = row['status'] == 'POSTED';
                return Row(
                  children: [
                    if (draft)
                      IconButton(
                        tooltip: Mn.edit,
                        onPressed: () => context.go('/journals/${row['id']}'),
                        icon: const Icon(Icons.edit_outlined),
                      ),
                    if (draft)
                      IconButton(
                        tooltip: Mn.delete,
                        onPressed: () => _delete('${row['id']}'),
                        icon: const Icon(Icons.delete_outline),
                      ),
                    if (posted)
                      IconButton(
                        tooltip: Mn.voidEntry,
                        onPressed: () => _void('${row['id']}'),
                        icon: const Icon(Icons.undo),
                      ),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
