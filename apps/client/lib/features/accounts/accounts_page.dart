import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kaikei_client/api/errors.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';
import 'package:kaikei_client/widgets/data_grid.dart';

class AccountsPage extends ConsumerStatefulWidget {
  const AccountsPage({super.key});

  @override
  ConsumerState<AccountsPage> createState() => _AccountsPageState();
}

class _AccountsPageState extends ConsumerState<AccountsPage> {
  List<Map<String, dynamic>> rows = [];
  String? error;
  String? editingId;
  final code = TextEditingController();
  final name = TextEditingController();
  final nameMn = TextEditingController();
  String accountClass = 'ASSET';
  String kind = 'OTHER';
  String normalBalance = 'DEBIT';

  @override
  void initState() {
    super.initState();
    reload();
  }

  @override
  void dispose() {
    code.dispose();
    name.dispose();
    nameMn.dispose();
    super.dispose();
  }

  Future<void> reload() async {
    try {
      final res = await ref.read(dioProvider).get<List<dynamic>>('/accounts');
      setState(() {
        rows = DataGrid.mapsOf(res.data);
        error = null;
      });
    } on DioException catch (err) {
      setState(() => error = apiError(err));
    }
  }

  void _fill(Map<String, dynamic> row) {
    setState(() {
      editingId = '${row['id']}';
      code.text = '${row['code'] ?? ''}';
      name.text = '${row['name'] ?? ''}';
      nameMn.text = '${row['nameMn'] ?? ''}';
      accountClass = '${row['class'] ?? 'ASSET'}';
      kind = '${row['kind'] ?? 'OTHER'}';
      normalBalance = '${row['normalBalance'] ?? 'DEBIT'}';
    });
  }

  void _clear() {
    editingId = null;
    code.clear();
    name.clear();
    nameMn.clear();
    accountClass = 'ASSET';
    kind = 'OTHER';
    normalBalance = 'DEBIT';
  }

  Future<void> _save() async {
    try {
      final dio = ref.read(dioProvider);
      if (editingId == null) {
        await dio.post('/accounts', data: {
          'code': code.text,
          'name': name.text.isEmpty ? nameMn.text : name.text,
          'nameMn': nameMn.text,
          'class': accountClass,
          'kind': kind,
          'normalBalance': normalBalance,
        });
      } else {
        await dio.patch('/accounts/$editingId', data: {
          'name': name.text.isEmpty ? nameMn.text : name.text,
          'nameMn': nameMn.text,
          'kind': kind,
        });
      }
      _clear();
      await reload();
    } catch (err) {
      setState(() => error = apiError(err));
    }
  }

  Future<void> _delete(String id) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text(Mn.delete),
        content: const Text('Энэ дансыг устгах уу?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text(Mn.cancel)),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text(Mn.delete)),
        ],
      ),
    );
    if (ok != true) {
      return;
    }
    try {
      await ref.read(dioProvider).delete('/accounts/$id');
      if (editingId == id) {
        _clear();
      }
      await reload();
    } catch (err) {
      setState(() => error = apiError(err));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(Mn.accounts, style: Theme.of(context).textTheme.headlineSmall),
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.end,
            children: [
              _field(code, 'Код', enabled: editingId == null),
              _field(nameMn, 'Нэр (MN)'),
              _field(name, 'Нэр (EN)'),
              SizedBox(
                width: 140,
                child: DropdownButtonFormField<String>(
                  key: ValueKey(accountClass),
                  isExpanded: true,
                  initialValue: accountClass,
                  items: const [
                    DropdownMenuItem(value: 'ASSET', child: Text('ASSET')),
                    DropdownMenuItem(value: 'LIABILITY', child: Text('LIABILITY')),
                    DropdownMenuItem(value: 'EQUITY', child: Text('EQUITY')),
                    DropdownMenuItem(value: 'REVENUE', child: Text('REVENUE')),
                    DropdownMenuItem(value: 'EXPENSE', child: Text('EXPENSE')),
                  ],
                  onChanged: editingId == null
                      ? (value) => setState(() => accountClass = value ?? 'ASSET')
                      : null,
                  decoration: const InputDecoration(labelText: 'Ангилал'),
                ),
              ),
              FilledButton(
                onPressed: _save,
                child: Text(editingId == null ? Mn.create : Mn.save),
              ),
              if (editingId != null)
                TextButton(onPressed: () => setState(_clear), child: const Text(Mn.cancel)),
            ],
          ),
          const SizedBox(height: 8),
          Expanded(
            child: DataGrid(
              rows: rows,
              columns: const ['code', 'nameMn', 'class', 'kind', 'normalBalance'],
              onRowTap: _fill,
              actions: (row) => Row(
                children: [
                  IconButton(
                    tooltip: Mn.edit,
                    onPressed: () => _fill(row),
                    icon: const Icon(Icons.edit_outlined),
                  ),
                  IconButton(
                    tooltip: Mn.delete,
                    onPressed: () => _delete('${row['id']}'),
                    icon: const Icon(Icons.delete_outline),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _field(TextEditingController controller, String label, {bool enabled = true}) {
    return SizedBox(
      width: 140,
      child: TextField(
        controller: controller,
        enabled: enabled,
        decoration: InputDecoration(labelText: label),
      ),
    );
  }
}
