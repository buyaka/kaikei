import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';

class RetailPosPage extends ConsumerStatefulWidget {
  const RetailPosPage({super.key});

  @override
  ConsumerState<RetailPosPage> createState() => _RetailPosPageState();
}

class _RetailPosPageState extends ConsumerState<RetailPosPage> {
  List<Map<String, dynamic>> items = [];
  final cart = <String, int>{};
  dynamic lastSale;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final res = await ref.read(dioProvider).get<List<dynamic>>('/inventory-items');
    setState(() {
      items = res.data!.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    });
  }

  Future<void> _checkout() async {
    try {
      final res = await ref.read(dioProvider).post<Map<String, dynamic>>(
        '/pos/checkout',
        data: {
          'channel': 'RETAIL',
          'lines': [
            for (final entry in cart.entries)
              if (entry.value > 0) {'itemId': entry.key, 'qty': '${entry.value}'},
          ],
        },
      );
      setState(() {
        lastSale = res.data;
        cart.clear();
        error = null;
      });
    } catch (err) {
      setState(() => error = '$err');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(Mn.retailPos, style: Theme.of(context).textTheme.headlineSmall),
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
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
                            cart[item['id'] as String] = (cart[item['id']] ?? 0) + 1;
                          }),
                          icon: const Icon(Icons.add),
                        ),
                        Text('${cart[item['id']] ?? 0}'),
                      ],
                    ),
                  ),
              ],
            ),
          ),
          FilledButton(onPressed: cart.isEmpty ? null : _checkout, child: const Text('Төлөх / e-barimt')),
          if (lastSale != null) SelectableText('Сүүлийн борлуулалт: $lastSale'),
        ],
      ),
    );
  }
}
