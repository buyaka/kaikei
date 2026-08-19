import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:kaikei_client/api/errors.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';

class JournalEditorPage extends ConsumerStatefulWidget {
  const JournalEditorPage({super.key, this.journalId});

  final String? journalId;

  @override
  ConsumerState<JournalEditorPage> createState() => _JournalEditorPageState();
}

class _Line {
  _Line({this.accountId, this.side = 'DEBIT', String amount = '', this.memo})
      : amount = TextEditingController(text: amount);

  String? accountId;
  String side;
  final TextEditingController amount;
  String? memo;

  void dispose() => amount.dispose();
}

class _JournalEditorPageState extends ConsumerState<JournalEditorPage> {
  final description = TextEditingController(text: 'Шинэ гүйлгээ');
  DateTime date = DateTime.now();
  String type = 'GENERAL';
  String status = 'DRAFT';
  List<Map<String, dynamic>> accounts = [];
  List<_Line> lines = [_Line(), _Line(side: 'CREDIT')];
  String? error;
  bool saving = false;
  bool loading = false;

  bool get isNew => widget.journalId == null;
  bool get canEdit => status == 'DRAFT';

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    description.dispose();
    for (final line in lines) {
      line.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final accountsRes = await ref.read(dioProvider).get<List<dynamic>>('/accounts');
      accounts = accountsRes.data!
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      if (widget.journalId != null) {
        final res = await ref.read(dioProvider).get<Map<String, dynamic>>(
          '/journals/${widget.journalId}',
        );
        final data = res.data!;
        description.text = '${data['description'] ?? ''}';
        type = '${data['type'] ?? 'GENERAL'}';
        status = '${data['status'] ?? 'DRAFT'}';
        date = DateTime.tryParse('${data['date']}') ?? date;
        for (final line in lines) {
          line.dispose();
        }
        final rawLines = (data['lines'] as List? ?? []).whereType<Map>();
        lines = [
          for (final line in rawLines)
            _Line(
              accountId: line['accountId'] as String?,
              side: '${line['side'] ?? 'DEBIT'}',
              amount: '${line['amount'] ?? ''}',
              memo: line['memo'] as String?,
            ),
        ];
        if (lines.length < 2) {
          lines = [_Line(), _Line(side: 'CREDIT')];
        }
      }
      setState(() => loading = false);
    } catch (err) {
      setState(() {
        error = '$err';
        loading = false;
      });
    }
  }

  Future<void> _save({required bool post}) async {
    final missing = lines.any(
      (line) => line.accountId == null || line.amount.text.trim().isEmpty,
    );
    if (missing) {
      setState(() => error = 'Данс болон дүнг бөглөнө үү');
      return;
    }
    final debit = lines
        .where((line) => line.side == 'DEBIT')
        .fold<double>(0, (sum, line) => sum + (double.tryParse(line.amount.text) ?? 0));
    final credit = lines
        .where((line) => line.side == 'CREDIT')
        .fold<double>(0, (sum, line) => sum + (double.tryParse(line.amount.text) ?? 0));
    if (debit <= 0 || credit <= 0) {
      setState(() => error = 'Дүн 0-ээс их байх ёстой');
      return;
    }
    if ((debit - credit).abs() > 0.009) {
      setState(() => error = 'Дебет кредит тэнцэх ёстой');
      return;
    }
    setState(() {
      saving = true;
      error = null;
    });
    try {
      final payload = {
        'date': date.toIso8601String(),
        'type': type,
        'description': description.text,
        'lines': [
          for (final line in lines)
            {
              'accountId': line.accountId,
              'side': line.side,
              'amount': line.amount.text,
              if (line.memo != null) 'memo': line.memo,
            },
        ],
      };
      final dio = ref.read(dioProvider);
      final Map<String, dynamic> saved;
      if (isNew) {
        saved = (await dio.post<Map<String, dynamic>>('/journals', data: payload)).data!;
      } else {
        saved = (await dio.patch<Map<String, dynamic>>(
          '/journals/${widget.journalId}',
          data: payload,
        )).data!;
      }
      if (post) {
        await dio.post('/journals/${saved['id']}/post');
      }
      if (mounted) {
        context.go('/journals');
      }
    } catch (err) {
      setState(() => error = apiError(err));
    } finally {
      if (mounted) {
        setState(() => saving = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return const Center(child: CircularProgressIndicator());
    }
    return Padding(
      padding: const EdgeInsets.all(16),
      child: ListView(
        children: [
          Text(
            isNew ? 'Журнал оруулах' : 'Журнал засах · $status',
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          const SizedBox(height: 12),
          TextField(
            controller: description,
            enabled: canEdit,
            decoration: const InputDecoration(labelText: 'Утга'),
          ),
          const SizedBox(height: 8),
          DropdownButtonFormField<String>(
            value: type,
            items: const [
              DropdownMenuItem(value: 'GENERAL', child: Text('Ерөнхий')),
              DropdownMenuItem(value: 'CASH', child: Text('Мөнгөн хөрөнгө')),
              DropdownMenuItem(value: 'INVENTORY', child: Text('Бараа материал')),
              DropdownMenuItem(value: 'FIXED_ASSET', child: Text('Үндсэн хөрөнгө')),
              DropdownMenuItem(value: 'SALES', child: Text('Борлуулалт')),
              DropdownMenuItem(value: 'PAYROLL', child: Text('Цалин')),
              DropdownMenuItem(value: 'DEPRECIATION', child: Text('Элэгдэл')),
              DropdownMenuItem(value: 'PRODUCTION', child: Text('Үйлдвэрлэл')),
              DropdownMenuItem(value: 'POS', child: Text('POS')),
            ],
            onChanged: canEdit ? (value) => setState(() => type = value ?? 'GENERAL') : null,
            decoration: const InputDecoration(labelText: 'Төрөл'),
          ),
          const SizedBox(height: 12),
          for (var i = 0; i < lines.length; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                children: [
                  Expanded(
                    flex: 3,
                    child: DropdownButtonFormField<String>(
                      value: lines[i].accountId,
                      items: [
                        for (final account in accounts)
                          DropdownMenuItem(
                            value: account['id'] as String,
                            child: Text('${account['code']} ${account['nameMn']}'),
                          ),
                      ],
                      onChanged: canEdit
                          ? (value) => setState(() => lines[i].accountId = value)
                          : null,
                      decoration: const InputDecoration(labelText: 'Данс'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  SizedBox(
                    width: 120,
                    child: DropdownButtonFormField<String>(
                      value: lines[i].side,
                      items: const [
                        DropdownMenuItem(value: 'DEBIT', child: Text(Mn.debit)),
                        DropdownMenuItem(value: 'CREDIT', child: Text(Mn.credit)),
                      ],
                      onChanged: canEdit
                          ? (value) => setState(() => lines[i].side = value ?? 'DEBIT')
                          : null,
                    ),
                  ),
                  const SizedBox(width: 8),
                  SizedBox(
                    width: 140,
                    child: TextField(
                      controller: lines[i].amount,
                      enabled: canEdit,
                      decoration: const InputDecoration(labelText: 'Дүн'),
                    ),
                  ),
                ],
              ),
            ),
          if (canEdit)
            TextButton.icon(
              onPressed: () => setState(() => lines.add(_Line())),
              icon: const Icon(Icons.add),
              label: const Text('Мөр нэмэх'),
            ),
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
          Row(
            children: [
              if (canEdit)
                FilledButton(
                  onPressed: saving ? null : () => _save(post: false),
                  child: const Text(Mn.save),
                ),
              if (canEdit) const SizedBox(width: 8),
              if (canEdit)
                FilledButton.tonal(
                  onPressed: saving ? null : () => _save(post: true),
                  child: const Text(Mn.post),
                ),
              const SizedBox(width: 8),
              TextButton(
                onPressed: () => context.go('/journals'),
                child: const Text('Буцах'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
