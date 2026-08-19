import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kaikei_client/api/errors.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';
import 'package:kaikei_client/widgets/data_grid.dart';

class FnbPosPage extends ConsumerStatefulWidget {
  const FnbPosPage({super.key});

  @override
  ConsumerState<FnbPosPage> createState() => _FnbPosPageState();
}

class _FnbPosPageState extends ConsumerState<FnbPosPage> {
  List<Map<String, dynamic>> tables = [];
  List<Map<String, dynamic>> items = [];
  List<Map<String, dynamic>> openOrders = [];
  final cart = <String, int>{};
  String? selectedTableId;
  String? error;
  String? message;
  final tableName = TextEditingController(text: 'Ширээ');
  final seats = TextEditingController(text: '4');

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    tableName.dispose();
    seats.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => error = null);
    try {
      final dio = ref.read(dioProvider);
      final results = await Future.wait([
        dio.get<List<dynamic>>('/fnb/tables'),
        dio.get<List<dynamic>>('/inventory-items'),
      ]);
      final loadedTables = DataGrid.mapsOf(results[0].data);
      final orders = <Map<String, dynamic>>[];
      for (final table in loadedTables) {
        for (final order in DataGrid.mapsOf(table['orders'])) {
          final lines = DataGrid.mapsOf(order['lines']);
          final total = lines.fold<double>(0, (sum, line) {
            final qty = double.tryParse('${line['qty']}') ?? 0;
            final price = double.tryParse('${line['unitPrice']}') ?? 0;
            return sum + qty * price;
          });
          orders.add({
            'id': order['id'],
            'table': table['name'],
            'status': order['status'],
            'lines': lines.length,
            'total': total.toStringAsFixed(2),
          });
        }
      }
      setState(() {
        tables = loadedTables;
        items = DataGrid.mapsOf(results[1].data);
        openOrders = orders;
        selectedTableId ??= tables.isEmpty ? null : tables.first['id'] as String?;
      });
    } on DioException catch (err) {
      setState(() => error = apiError(err));
    }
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

  Future<void> _openOrder() async {
    final lines = [
      for (final entry in cart.entries)
        if (entry.value > 0) {'itemId': entry.key, 'qty': '${entry.value}'},
    ];
    if (selectedTableId == null || lines.isEmpty) {
      setState(() => error = 'Ширээ болон хоол сонгоно уу');
      return;
    }
    await _run(() async {
      await ref.read(dioProvider).post('/fnb/orders', data: {
        'tableId': selectedTableId,
        'lines': lines,
      });
      cart.clear();
    }, 'Захиалга нээлээ');
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(Mn.fnbPos, style: Theme.of(context).textTheme.headlineSmall),
          const Text('Ширээ сонгоод хоол нэмээд захиалга нээнэ. Төлбөр хийхэд журнал + e-barimt stub үүснэ.'),
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
          if (message != null) Text(message!),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _field(tableName, 'Ширээний нэр'),
              _field(seats, 'Суудал'),
              FilledButton.tonal(
                onPressed: () => _run(() async {
                  await ref.read(dioProvider).post('/fnb/tables', data: {
                    'name': tableName.text,
                    'seats': int.tryParse(seats.text) ?? 4,
                  });
                }, 'Ширээ нэмлээ'),
                child: const Text('Ширээ нэмэх'),
              ),
              IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
            ],
          ),
          const SizedBox(height: 8),
          SizedBox(
            height: 88,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                for (final table in tables)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(
                        '${table['name']} (${DataGrid.mapsOf(table['orders']).length} захиалга)',
                      ),
                      selected: selectedTableId == table['id'],
                      onSelected: (_) => setState(() => selectedTableId = table['id'] as String?),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: Row(
              children: [
                Expanded(
                  child: ListView(
                    children: [
                      for (final item in items)
                        ListTile(
                          title: Text('${item['name']}'),
                          subtitle: Text('${item['sellPrice']} ₮'),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              IconButton(
                                onPressed: () => setState(() {
                                  final id = item['id'] as String;
                                  final next = (cart[id] ?? 0) - 1;
                                  if (next <= 0) {
                                    cart.remove(id);
                                  } else {
                                    cart[id] = next;
                                  }
                                }),
                                icon: const Icon(Icons.remove),
                              ),
                              Text('${cart[item['id']] ?? 0}'),
                              IconButton(
                                onPressed: () => setState(() {
                                  final id = item['id'] as String;
                                  cart[id] = (cart[id] ?? 0) + 1;
                                }),
                                icon: const Icon(Icons.add),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
                const VerticalDivider(width: 1),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      FilledButton(
                        onPressed: _openOrder,
                        child: const Text('Захиалга нээх'),
                      ),
                      const SizedBox(height: 8),
                      const Text('Нээлттэй захиалга'),
                      Expanded(
                        child: DataGrid(
                          rows: openOrders,
                          columns: const ['table', 'status', 'lines', 'total'],
                          actions: (row) => FilledButton.tonal(
                            onPressed: () => _run(() async {
                              final sale = await ref.read(dioProvider).post<Map<String, dynamic>>(
                                '/fnb/orders/${row['id']}/checkout',
                              );
                              setState(() {
                                message = 'Төлбөр ${sale.data?['total'] ?? ''} ₮ / e-barimt';
                              });
                            }, 'Төлбөр амжилттай'),
                            child: const Text('Төлөх'),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _field(TextEditingController controller, String label) {
    return SizedBox(
      width: 140,
      child: TextField(controller: controller, decoration: InputDecoration(labelText: label)),
    );
  }
}
