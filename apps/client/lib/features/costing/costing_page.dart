import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kaikei_client/api/errors.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';
import 'package:kaikei_client/widgets/data_grid.dart';

class _BomLine {
  String? componentId;
  final qty = TextEditingController(text: '1');

  void dispose() => qty.dispose();
}

class CostingPage extends ConsumerStatefulWidget {
  const CostingPage({super.key});

  @override
  ConsumerState<CostingPage> createState() => _CostingPageState();
}

class _CostingPageState extends ConsumerState<CostingPage> with SingleTickerProviderStateMixin {
  late final TabController tabs;
  String? error;
  String? message;

  List<Map<String, dynamic>> boms = [];
  List<Map<String, dynamic>> orders = [];
  List<Map<String, dynamic>> items = [];
  String? selectedBomId;
  String? finishedItemId;
  String? componentItemId;
  final orderQty = TextEditingController(text: '1');
  final bomName = TextEditingController(text: 'Шинэ жор');
  final outputQty = TextEditingController(text: '1');
  List<_BomLine> bomLines = [_BomLine()];

  @override
  void initState() {
    super.initState();
    tabs = TabController(length: 2, vsync: this);
    _load();
  }

  @override
  void dispose() {
    tabs.dispose();
    orderQty.dispose();
    bomName.dispose();
    outputQty.dispose();
    for (final line in bomLines) {
      line.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => error = null);
    try {
      final dio = ref.read(dioProvider);
      final results = await Future.wait([
        dio.get<List<dynamic>>('/costing/boms'),
        dio.get<List<dynamic>>('/costing/orders'),
        dio.get<List<dynamic>>('/inventory-items'),
      ]);
      setState(() {
        boms = DataGrid.mapsOf(results[0].data).map(_bomRow).toList();
        orders = DataGrid.mapsOf(results[1].data).map(_orderRow).toList();
        items = DataGrid.mapsOf(results[2].data);
        selectedBomId ??= boms.isEmpty ? null : boms.first['id'] as String?;
        finishedItemId ??= items.isEmpty ? null : items.first['id'] as String?;
        componentItemId ??= items.length > 1 ? items[1]['id'] as String? : finishedItemId;
        if (bomLines.first.componentId == null) {
          bomLines.first.componentId = componentItemId;
        }
      });
    } on DioException catch (err) {
      setState(() => error = apiError(err));
    }
  }

  Map<String, dynamic> _bomRow(Map<String, dynamic> row) {
    final finished = row['finishedItem'] is Map ? Map<String, dynamic>.from(row['finishedItem'] as Map) : {};
    final lines = DataGrid.mapsOf(row['lines']);
    final components = [
      for (final line in lines)
        '${(line['component'] is Map ? line['component']['sku'] : '')}×${line['qty']}',
    ].join(', ');
    return {
      'id': row['id'],
      'name': row['name'],
      'finished': '${finished['sku'] ?? ''} ${finished['name'] ?? ''}',
      'outputQty': row['outputQty'],
      'components': components,
    };
  }

  Map<String, dynamic> _orderRow(Map<String, dynamic> row) {
    final bom = row['bom'] is Map ? Map<String, dynamic>.from(row['bom'] as Map) : {};
    final item = row['finishedItem'] is Map ? Map<String, dynamic>.from(row['finishedItem'] as Map) : {};
    return {
      'id': row['id'],
      'bom': bom['name'],
      'item': item['name'],
      'qty': row['qty'],
      'status': row['status'],
      'unitCost': row['unitCost'] ?? '',
    };
  }

  Future<void> _run(Future<void> Function() action, String ok) async {
    try {
      await action();
      setState(() {
        message = ok;
        error = null;
      });
      await _load();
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
          Text(Mn.costing, style: Theme.of(context).textTheme.headlineSmall),
          const Text('Жор (BOM) → үйлдвэрлэлийн захиалга → дуусгахад материал зарцуулалт санхүүд орно.'),
          TabBar(
            controller: tabs,
            tabs: const [
              Tab(text: 'Жор'),
              Tab(text: 'Үйлдвэрлэл'),
            ],
          ),
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
          if (message != null) Text(message!),
          Expanded(
            child: TabBarView(
              controller: tabs,
              children: [
                _bomsTab(),
                _ordersTab(),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _bomsTab() {
    return Column(
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.end,
          children: [
            _field(bomName, 'Жорын нэр'),
            SizedBox(
              width: 220,
              child: DropdownButtonFormField<String>(
                key: ValueKey('fg-$finishedItemId'),
                isExpanded: true,
                initialValue: finishedItemId,
                items: [
                  for (final item in items)
                    DropdownMenuItem(
                      value: item['id'] as String,
                      child: Text('${item['sku']} ${item['name']}', overflow: TextOverflow.ellipsis),
                    ),
                ],
                onChanged: (value) => setState(() => finishedItemId = value),
                decoration: const InputDecoration(labelText: 'Бэлэн бүтээгдэхүүн'),
              ),
            ),
            _field(outputQty, 'Гаралтын тоо'),
          ],
        ),
        for (var i = 0; i < bomLines.length; i++)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Row(
              children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    key: ValueKey('c-$i-${bomLines[i].componentId}'),
                    isExpanded: true,
                    initialValue: bomLines[i].componentId,
                    items: [
                      for (final item in items)
                        DropdownMenuItem(
                          value: item['id'] as String,
                          child: Text('${item['sku']} ${item['name']}', overflow: TextOverflow.ellipsis),
                        ),
                    ],
                    onChanged: (value) => setState(() => bomLines[i].componentId = value),
                    decoration: const InputDecoration(labelText: 'Орц'),
                  ),
                ),
                const SizedBox(width: 8),
                SizedBox(
                  width: 100,
                  child: TextField(
                    controller: bomLines[i].qty,
                    decoration: const InputDecoration(labelText: 'Тоо'),
                  ),
                ),
              ],
            ),
          ),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: () => setState(() {
              bomLines.add(_BomLine()..componentId = componentItemId);
            }),
            icon: const Icon(Icons.add),
            label: const Text('Орц нэмэх'),
          ),
        ),
        Align(
          alignment: Alignment.centerLeft,
          child: FilledButton(
            onPressed: () => _run(() async {
              await ref.read(dioProvider).post('/costing/boms', data: {
                'name': bomName.text,
                'finishedItemId': finishedItemId,
                'outputQty': outputQty.text,
                'lines': [
                  for (final line in bomLines)
                    if (line.componentId != null)
                      {'componentId': line.componentId, 'qty': line.qty.text},
                ],
              });
            }, 'Жор хадгаллаа'),
            child: const Text(Mn.create),
          ),
        ),
        const SizedBox(height: 8),
        Expanded(
          child: DataGrid(
            rows: boms,
            columns: const ['name', 'finished', 'outputQty', 'components'],
          ),
        ),
      ],
    );
  }

  Widget _ordersTab() {
    return Column(
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.end,
          children: [
            SizedBox(
              width: 260,
              child: DropdownButtonFormField<String>(
                key: ValueKey(selectedBomId),
                isExpanded: true,
                initialValue: selectedBomId,
                items: [
                  for (final bom in boms)
                    DropdownMenuItem(
                      value: bom['id'] as String,
                      child: Text('${bom['name']}', overflow: TextOverflow.ellipsis),
                    ),
                ],
                onChanged: (value) => setState(() => selectedBomId = value),
                decoration: const InputDecoration(labelText: 'Жор'),
              ),
            ),
            _field(orderQty, 'Тоо'),
            FilledButton(
              onPressed: selectedBomId == null
                  ? null
                  : () => _run(() async {
                        await ref.read(dioProvider).post('/costing/orders', data: {
                          'bomId': selectedBomId,
                          'qty': orderQty.text,
                        });
                      }, 'Захиалга үүсгэлээ'),
              child: const Text('Захиалга нээх'),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Expanded(
          child: DataGrid(
            rows: orders,
            columns: const ['bom', 'item', 'qty', 'status', 'unitCost'],
            actions: (row) {
              if (row['status'] == 'COMPLETED') {
                return const Text('Дууссан');
              }
              return FilledButton.tonal(
                onPressed: () => _run(() async {
                  await ref.read(dioProvider).post('/costing/orders/${row['id']}/complete');
                }, 'Үйлдвэрлэл дуусгалаа'),
                child: const Text('Дуусгах'),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _field(TextEditingController controller, String label) {
    return SizedBox(
      width: 140,
      child: TextField(controller: controller, decoration: InputDecoration(labelText: label)),
    );
  }
}
