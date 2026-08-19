import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kaikei_client/api/errors.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';
import 'package:kaikei_client/widgets/data_grid.dart';

class SettingsPage extends ConsumerStatefulWidget {
  const SettingsPage({super.key});

  @override
  ConsumerState<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends ConsumerState<SettingsPage> with SingleTickerProviderStateMixin {
  late final TabController tabs;
  String? error;

  List<Map<String, dynamic>> counterparties = [];
  List<Map<String, dynamic>> openings = [];
  List<Map<String, dynamic>> maps = [];
  List<Map<String, dynamic>> accounts = [];
  List<Map<String, dynamic>> items = [];
  List<Map<String, dynamic>> openingsInv = [];
  List<Map<String, dynamic>> assets = [];

  String? editingPartyId;
  String? editingOpeningId;
  String? editingMapId;
  String? editingInvId;
  String? editingFaId;

  final partyCode = TextEditingController();
  final partyName = TextEditingController();
  bool partyCustomer = true;
  bool partySupplier = false;

  final openDebit = TextEditingController(text: '0');
  final openCredit = TextEditingController(text: '0');
  String? openAccountId;

  final mapLine = TextEditingController(text: 'cash');
  String mapStatement = 'position';
  String? mapAccountId;

  final invQty = TextEditingController(text: '1');
  final invCost = TextEditingController(text: '0');
  String? invItemId;

  final faCode = TextEditingController();
  final faName = TextEditingController();
  final faCost = TextEditingController(text: '0');
  final faLife = TextEditingController(text: '60');
  final faDep = TextEditingController(text: '0');
  String? faAccountId;

  @override
  void initState() {
    super.initState();
    tabs = TabController(length: 5, vsync: this);
    reload();
  }

  @override
  void dispose() {
    tabs.dispose();
    partyCode.dispose();
    partyName.dispose();
    openDebit.dispose();
    openCredit.dispose();
    mapLine.dispose();
    invQty.dispose();
    invCost.dispose();
    faCode.dispose();
    faName.dispose();
    faCost.dispose();
    faLife.dispose();
    faDep.dispose();
    super.dispose();
  }

  Future<void> reload() async {
    setState(() => error = null);
    try {
      final dio = ref.read(dioProvider);
      final results = await Future.wait([
        dio.get<List<dynamic>>('/counterparties'),
        dio.get<List<dynamic>>('/opening-balances'),
        dio.get<List<dynamic>>('/report-maps'),
        dio.get<List<dynamic>>('/accounts'),
        dio.get<List<dynamic>>('/inventory-items'),
        dio.get<List<dynamic>>('/opening-inventory'),
        dio.get<List<dynamic>>('/fixed-assets'),
      ]);
      setState(() {
        counterparties = DataGrid.mapsOf(results[0].data);
        openings = DataGrid.mapsOf(results[1].data).map((row) {
          final account = row['account'] is Map ? Map<String, dynamic>.from(row['account'] as Map) : {};
          return {
            'id': row['id'],
            'accountId': row['accountId'],
            'code': account['code'],
            'name': account['nameMn'],
            'asOf': '${row['asOf']}'.split('T').first,
            'debit': row['debit'],
            'credit': row['credit'],
          };
        }).toList();
        maps = DataGrid.mapsOf(results[2].data).map((row) {
          final account = row['account'] is Map ? Map<String, dynamic>.from(row['account'] as Map) : {};
          return {
            'id': row['id'],
            'accountId': row['accountId'],
            'statement': row['statement'],
            'lineKey': row['lineKey'],
            'account': '${account['code'] ?? ''} ${account['nameMn'] ?? ''}',
          };
        }).toList();
        accounts = DataGrid.mapsOf(results[3].data);
        items = DataGrid.mapsOf(results[4].data);
        openingsInv = DataGrid.mapsOf(results[5].data).map((row) {
          final item = row['item'] is Map ? Map<String, dynamic>.from(row['item'] as Map) : {};
          return {
            'id': row['id'],
            'itemId': row['itemId'],
            'sku': item['sku'],
            'name': item['name'],
            'qty': row['qtyIn'],
            'unitCost': row['unitCost'],
            'asOf': '${row['occurredAt']}'.split('T').first,
          };
        }).toList();
        assets = DataGrid.mapsOf(results[6].data);
        openAccountId ??= accounts.isEmpty ? null : accounts.first['id'] as String?;
        mapAccountId ??= accounts.isEmpty ? null : accounts.first['id'] as String?;
        invItemId ??= items.isEmpty ? null : items.first['id'] as String?;
        faAccountId ??= accounts.isEmpty ? null : accounts.first['id'] as String?;
      });
    } on DioException catch (err) {
      setState(() => error = apiError(err));
    }
  }

  Future<void> _run(Future<void> Function() action) async {
    try {
      await action();
      await reload();
    } catch (err) {
      setState(() => error = apiError(err));
    }
  }

  Future<bool> _confirmDelete() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text(Mn.delete),
        content: const Text('Энэ бичлэгийг устгах уу?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text(Mn.cancel)),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text(Mn.delete)),
        ],
      ),
    );
    return ok ?? false;
  }

  Future<void> _delete(String path) async {
    if (!await _confirmDelete()) {
      return;
    }
    await _run(() async {
      await ref.read(dioProvider).delete(path);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(Mn.settings, style: Theme.of(context).textTheme.headlineSmall),
          TabBar(
            controller: tabs,
            isScrollable: true,
            tabs: const [
              Tab(text: 'Харилцагч'),
              Tab(text: 'Дансны эхний үлдэгдэл'),
              Tab(text: 'Тайлангийн мөр'),
              Tab(text: 'Барааны эхний үлдэгдэл'),
              Tab(text: 'ҮХ эхний үлдэгдэл'),
            ],
          ),
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
          Expanded(
            child: TabBarView(
              controller: tabs,
              children: [
                _pane(
                  child: DataGrid(
                    rows: counterparties,
                    columns: const ['code', 'name', 'isCustomer', 'isSupplier'],
                    onRowTap: _fillParty,
                    actions: (row) => _rowActions(
                      onEdit: () => _fillParty(row),
                      onDelete: () => _delete('/counterparties/${row['id']}'),
                    ),
                  ),
                  form: [
                    _field(partyCode, 'Код'),
                    _field(partyName, 'Нэр'),
                    FilterChip(
                      label: const Text('Харилцагч'),
                      selected: partyCustomer,
                      onSelected: (value) => setState(() => partyCustomer = value),
                    ),
                    FilterChip(
                      label: const Text('Нийлүүлэгч'),
                      selected: partySupplier,
                      onSelected: (value) => setState(() => partySupplier = value),
                    ),
                    _saveButton(editingPartyId != null, () => _run(() async {
                      final data = {
                        'code': partyCode.text,
                        'name': partyName.text,
                        'isCustomer': partyCustomer,
                        'isSupplier': partySupplier,
                      };
                      final dio = ref.read(dioProvider);
                      if (editingPartyId == null) {
                        await dio.post('/counterparties', data: data);
                      } else {
                        await dio.patch('/counterparties/$editingPartyId', data: data);
                      }
                      _clearParty();
                    })),
                    if (editingPartyId != null) _cancelButton(_clearParty),
                  ],
                ),
                _pane(
                  child: DataGrid(
                    rows: openings,
                    columns: const ['code', 'name', 'asOf', 'debit', 'credit'],
                    onRowTap: _fillOpening,
                    actions: (row) => _rowActions(
                      onEdit: () => _fillOpening(row),
                      onDelete: () => _delete('/opening-balances/${row['id']}'),
                    ),
                  ),
                  form: [
                    _accountDropdown((value) => setState(() => openAccountId = value), openAccountId),
                    _field(openDebit, Mn.debit),
                    _field(openCredit, Mn.credit),
                    _saveButton(editingOpeningId != null, () => _run(() async {
                      final dio = ref.read(dioProvider);
                      final data = {
                        'accountId': openAccountId,
                        'asOf': DateTime.now().toIso8601String(),
                        'debit': openDebit.text,
                        'credit': openCredit.text,
                      };
                      if (editingOpeningId == null) {
                        await dio.post('/opening-balances', data: data);
                      } else {
                        await dio.patch('/opening-balances/$editingOpeningId', data: data);
                      }
                      _clearOpening();
                    })),
                    if (editingOpeningId != null) _cancelButton(_clearOpening),
                  ],
                ),
                _pane(
                  child: DataGrid(
                    rows: maps,
                    columns: const ['statement', 'lineKey', 'account'],
                    onRowTap: _fillMap,
                    actions: (row) => _rowActions(
                      onEdit: () => _fillMap(row),
                      onDelete: () => _delete('/report-maps/${row['id']}'),
                    ),
                  ),
                  form: [
                    SizedBox(
                      width: 160,
                      child: DropdownButtonFormField<String>(
                        key: ValueKey(mapStatement),
                        isExpanded: true,
                        initialValue: mapStatement,
                        items: const [
                          DropdownMenuItem(value: 'position', child: Text('Байдал')),
                          DropdownMenuItem(value: 'income', child: Text('Орлого')),
                        ],
                        onChanged: (value) => setState(() => mapStatement = value ?? 'position'),
                      ),
                    ),
                    _field(mapLine, 'Мөрийн түлхүүр'),
                    _accountDropdown((value) => setState(() => mapAccountId = value), mapAccountId),
                    _saveButton(editingMapId != null, () => _run(() async {
                      final dio = ref.read(dioProvider);
                      final data = {
                        'statement': mapStatement,
                        'lineKey': mapLine.text,
                        'accountId': mapAccountId,
                      };
                      if (editingMapId == null) {
                        await dio.post('/report-maps', data: data);
                      } else {
                        await dio.patch('/report-maps/$editingMapId', data: data);
                      }
                      _clearMap();
                    })),
                    if (editingMapId != null) _cancelButton(_clearMap),
                  ],
                ),
                _pane(
                  child: DataGrid(
                    rows: openingsInv,
                    columns: const ['sku', 'name', 'qty', 'unitCost', 'asOf'],
                    onRowTap: _fillInv,
                    actions: (row) => _rowActions(
                      onEdit: () => _fillInv(row),
                      onDelete: () => _delete('/opening-inventory/${row['id']}'),
                    ),
                  ),
                  form: [
                    SizedBox(
                      width: 220,
                      child: DropdownButtonFormField<String>(
                        key: ValueKey(invItemId),
                        isExpanded: true,
                        initialValue: invItemId,
                        items: [
                          for (final item in items)
                            DropdownMenuItem(
                              value: item['id'] as String,
                              child: Text(
                                '${item['sku']} ${item['name']}',
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                        ],
                        onChanged: (value) => setState(() => invItemId = value),
                        decoration: const InputDecoration(labelText: 'Бараа'),
                      ),
                    ),
                    _field(invQty, 'Тоо'),
                    _field(invCost, 'Нэгж өртөг'),
                    _saveButton(editingInvId != null, () => _run(() async {
                      final dio = ref.read(dioProvider);
                      final data = {
                        'itemId': invItemId,
                        'qty': invQty.text,
                        'unitCost': invCost.text,
                        'asOf': DateTime.now().toIso8601String(),
                      };
                      if (editingInvId == null) {
                        await dio.post('/opening-inventory', data: data);
                      } else {
                        await dio.patch('/opening-inventory/$editingInvId', data: data);
                      }
                      _clearInv();
                    })),
                    if (editingInvId != null) _cancelButton(_clearInv),
                  ],
                ),
                _pane(
                  child: DataGrid(
                    rows: [
                      for (final asset in assets)
                        {
                          'id': asset['id'],
                          'accountId': asset['accountId'],
                          'code': asset['code'],
                          'name': asset['name'],
                          'acquisitionCost': asset['acquisitionCost'],
                          'accumulatedDep': asset['accumulatedDep'],
                          'usefulLifeMonths': asset['usefulLifeMonths'],
                        },
                    ],
                    columns: const ['code', 'name', 'acquisitionCost', 'accumulatedDep', 'usefulLifeMonths'],
                    onRowTap: _fillFa,
                    actions: (row) => _rowActions(
                      onEdit: () => _fillFa(row),
                      onDelete: () => _delete('/fixed-assets/${row['id']}'),
                    ),
                  ),
                  form: [
                    _field(faCode, 'Код'),
                    _field(faName, 'Нэр'),
                    _accountDropdown((value) => setState(() => faAccountId = value), faAccountId),
                    _field(faCost, 'Өртөг'),
                    _field(faLife, 'Ашиглалт (сар)'),
                    _field(faDep, 'Хуримтлагдсан элэгдэл'),
                    _saveButton(editingFaId != null, () => _run(() async {
                      final dio = ref.read(dioProvider);
                      final data = {
                        'code': faCode.text,
                        'name': faName.text,
                        'accountId': faAccountId,
                        'acquiredAt': DateTime.now().toIso8601String(),
                        'acquisitionCost': faCost.text,
                        'usefulLifeMonths': int.tryParse(faLife.text) ?? 60,
                        'accumulatedDep': faDep.text,
                      };
                      if (editingFaId == null) {
                        await dio.post('/fixed-assets', data: data);
                      } else {
                        await dio.patch('/fixed-assets/$editingFaId', data: data);
                      }
                      _clearFa();
                    })),
                    if (editingFaId != null) _cancelButton(_clearFa),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  void _fillParty(Map<String, dynamic> row) {
    setState(() {
      editingPartyId = '${row['id']}';
      partyCode.text = '${row['code'] ?? ''}';
      partyName.text = '${row['name'] ?? ''}';
      partyCustomer = row['isCustomer'] == true;
      partySupplier = row['isSupplier'] == true;
    });
  }

  void _clearParty() {
    editingPartyId = null;
    partyCode.clear();
    partyName.clear();
    partyCustomer = true;
    partySupplier = false;
  }

  void _fillOpening(Map<String, dynamic> row) {
    setState(() {
      editingOpeningId = '${row['id']}';
      openAccountId = row['accountId'] as String?;
      openDebit.text = '${row['debit'] ?? '0'}';
      openCredit.text = '${row['credit'] ?? '0'}';
    });
  }

  void _clearOpening() {
    editingOpeningId = null;
    openDebit.text = '0';
    openCredit.text = '0';
  }

  void _fillMap(Map<String, dynamic> row) {
    setState(() {
      editingMapId = '${row['id']}';
      mapStatement = '${row['statement'] ?? 'position'}';
      mapLine.text = '${row['lineKey'] ?? ''}';
      mapAccountId = row['accountId'] as String?;
    });
  }

  void _clearMap() {
    editingMapId = null;
    mapLine.text = 'cash';
    mapStatement = 'position';
  }

  void _fillInv(Map<String, dynamic> row) {
    setState(() {
      editingInvId = '${row['id']}';
      invItemId = row['itemId'] as String?;
      invQty.text = '${row['qty'] ?? '1'}';
      invCost.text = '${row['unitCost'] ?? '0'}';
    });
  }

  void _clearInv() {
    editingInvId = null;
    invQty.text = '1';
    invCost.text = '0';
  }

  void _fillFa(Map<String, dynamic> row) {
    setState(() {
      editingFaId = '${row['id']}';
      faAccountId = row['accountId'] as String?;
      faCode.text = '${row['code'] ?? ''}';
      faName.text = '${row['name'] ?? ''}';
      faCost.text = '${row['acquisitionCost'] ?? '0'}';
      faLife.text = '${row['usefulLifeMonths'] ?? '60'}';
      faDep.text = '${row['accumulatedDep'] ?? '0'}';
    });
  }

  void _clearFa() {
    editingFaId = null;
    faCode.clear();
    faName.clear();
    faCost.text = '0';
    faLife.text = '60';
    faDep.text = '0';
  }

  Widget _rowActions({required VoidCallback onEdit, required VoidCallback onDelete}) {
    return Row(
      children: [
        IconButton(tooltip: Mn.edit, onPressed: onEdit, icon: const Icon(Icons.edit_outlined)),
        IconButton(tooltip: Mn.delete, onPressed: onDelete, icon: const Icon(Icons.delete_outline)),
      ],
    );
  }

  Widget _saveButton(bool editing, VoidCallback onPressed) {
    return FilledButton(
      onPressed: onPressed,
      child: Text(editing ? Mn.save : Mn.create),
    );
  }

  Widget _cancelButton(VoidCallback onPressed) {
    return TextButton(
      onPressed: () => setState(onPressed),
      child: const Text(Mn.cancel),
    );
  }

  Widget _field(TextEditingController controller, String label) {
    return SizedBox(
      width: 140,
      child: TextField(controller: controller, decoration: InputDecoration(labelText: label)),
    );
  }

  Widget _accountDropdown(ValueChanged<String?> onChanged, String? value) {
    return SizedBox(
      width: 280,
      child: DropdownButtonFormField<String>(
        key: ValueKey(value),
        isExpanded: true,
        initialValue: value,
        items: [
          for (final account in accounts)
            DropdownMenuItem(
              value: account['id'] as String,
              child: Text(
                '${account['code']} ${account['nameMn']}',
                overflow: TextOverflow.ellipsis,
              ),
            ),
        ],
        onChanged: onChanged,
        decoration: const InputDecoration(labelText: 'Данс'),
      ),
    );
  }

  Widget _pane({required Widget child, required List<Widget> form}) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: Wrap(
            spacing: 8,
            runSpacing: 12,
            crossAxisAlignment: WrapCrossAlignment.end,
            children: form,
          ),
        ),
        Expanded(child: child),
      ],
    );
  }
}
