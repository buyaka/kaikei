import 'package:flutter/material.dart';
import 'package:kaikei_client/l10n/mn.dart';

class DataGrid extends StatelessWidget {
  const DataGrid({
    super.key,
    required this.rows,
    this.columns,
    this.onRowTap,
    this.actions,
  });

  final List<Map<String, dynamic>> rows;
  final List<String>? columns;
  final void Function(Map<String, dynamic> row)? onRowTap;
  final Widget Function(Map<String, dynamic> row)? actions;

  static List<Map<String, dynamic>> mapsOf(dynamic data) {
    if (data is List) {
      return data.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    }
    return [];
  }

  static bool isScalar(dynamic value) {
    return value == null || value is num || value is String || value is bool;
  }

  static const _hiddenKeys = {
    'id',
    'organizationId',
    'accountId',
    'createdAt',
    'updatedAt',
    'employeeId',
    'counterpartyId',
    'itemId',
    'runId',
    'bomId',
  };

  List<String> get resolvedColumns {
    if (columns != null) {
      return columns!;
    }
    if (rows.isEmpty) {
      return [];
    }
    return rows.first.keys
        .where((key) => !_hiddenKeys.contains(key) && isScalar(rows.first[key]))
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    final cols = resolvedColumns;
    if (rows.isEmpty) {
      return const Text('Мэдээлэл алга');
    }
    return SingleChildScrollView(
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: DataTable(
          columns: [
            for (final column in cols) DataColumn(label: Text(Mn.col(column))),
            if (actions != null) const DataColumn(label: Text('')),
          ],
          rows: [
            for (final row in rows)
              DataRow(
                onSelectChanged: onRowTap == null ? null : (_) => onRowTap!(row),
                cells: [
                  for (final column in cols) DataCell(Text(Mn.cell(row[column]))),
                  if (actions != null) DataCell(actions!(row)),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

class KeyValueTable extends StatelessWidget {
  const KeyValueTable({super.key, required this.data});

  final Map<String, dynamic> data;

  @override
  Widget build(BuildContext context) {
    final entries = data.entries.where((e) => DataGrid.isScalar(e.value)).toList();
    return DataTable(
      columns: const [
        DataColumn(label: Text('Талбар')),
        DataColumn(label: Text('Утга')),
      ],
      rows: [
        for (final entry in entries)
          DataRow(
            cells: [
              DataCell(Text(Mn.col(entry.key))),
              DataCell(Text(Mn.cell(entry.value))),
            ],
          ),
      ],
    );
  }
}
