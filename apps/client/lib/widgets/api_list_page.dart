import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';

class ApiListPage extends ConsumerStatefulWidget {
  const ApiListPage({
    super.key,
    required this.title,
    required this.path,
    required this.columns,
    this.cell,
    this.trailing,
  });

  final String title;
  final String path;
  final List<String> columns;
  final String Function(Map<String, dynamic> row, String column)? cell;
  final Widget Function(VoidCallback reload)? trailing;

  @override
  ConsumerState<ApiListPage> createState() => _ApiListPageState();
}

class _ApiListPageState extends ConsumerState<ApiListPage> {
  List<Map<String, dynamic>> rows = [];
  String? error;
  bool loading = true;

  @override
  void initState() {
    super.initState();
    reload();
  }

  Future<void> reload() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final response = await ref.read(dioProvider).get<dynamic>(widget.path);
      final data = response.data;
      final list = data is List ? data : <dynamic>[];
      setState(() {
        rows = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        loading = false;
      });
    } on DioException catch (err) {
      setState(() {
        error = err.message;
        loading = false;
      });
    }
  }

  String valueOf(Map<String, dynamic> row, String column) {
    if (widget.cell != null) {
      return widget.cell!(row, column);
    }
    return Mn.cell(row[column]);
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
              Text(widget.title, style: Theme.of(context).textTheme.headlineSmall),
              const Spacer(),
              if (widget.trailing != null) widget.trailing!(reload),
              IconButton(onPressed: reload, icon: const Icon(Icons.refresh)),
            ],
          ),
          if (loading) const LinearProgressIndicator(),
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
          const SizedBox(height: 8),
          Expanded(
            child: SingleChildScrollView(
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: DataTable(
                  columns: [for (final c in widget.columns) DataColumn(label: Text(Mn.col(c)))],
                  rows: [
                    for (final row in rows)
                      DataRow(
                        cells: [
                          for (final c in widget.columns) DataCell(Text(valueOf(row, c))),
                        ],
                      ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
