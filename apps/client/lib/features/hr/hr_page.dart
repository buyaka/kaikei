import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kaikei_client/api/errors.dart';
import 'package:kaikei_client/api/session.dart';
import 'package:kaikei_client/l10n/mn.dart';
import 'package:kaikei_client/widgets/data_grid.dart';

class HrPage extends ConsumerStatefulWidget {
  const HrPage({super.key});

  @override
  ConsumerState<HrPage> createState() => _HrPageState();
}

class _HrPageState extends ConsumerState<HrPage> with SingleTickerProviderStateMixin {
  late final TabController tabs;
  String? error;
  String? message;

  List<Map<String, dynamic>> employees = [];
  List<Map<String, dynamic>> attendance = [];
  List<Map<String, dynamic>> runs = [];
  List<Map<String, dynamic>> runItems = [];
  String? selectedRunId;
  String? employeeId;

  final empCode = TextEditingController();
  final empName = TextEditingController();
  final empPosition = TextEditingController();
  final empSalary = TextEditingController(text: '1500000');
  final csv = TextEditingController();

  @override
  void initState() {
    super.initState();
    tabs = TabController(length: 3, vsync: this);
    _load();
  }

  @override
  void dispose() {
    tabs.dispose();
    empCode.dispose();
    empName.dispose();
    empPosition.dispose();
    empSalary.dispose();
    csv.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => error = null);
    try {
      final dio = ref.read(dioProvider);
      final results = await Future.wait([
        dio.get<List<dynamic>>('/employees'),
        dio.get<List<dynamic>>('/attendance'),
        dio.get<List<dynamic>>('/payroll'),
      ]);
      setState(() {
        employees = DataGrid.mapsOf(results[0].data);
        attendance = DataGrid.mapsOf(results[1].data).map(_attendanceRow).toList();
        runs = DataGrid.mapsOf(results[2].data).map(_runRow).toList();
        employeeId ??= employees.isEmpty ? null : employees.first['id'] as String?;
        if (selectedRunId != null) {
          final match = DataGrid.mapsOf(results[2].data).where((row) => row['id'] == selectedRunId);
          runItems = match.isEmpty ? [] : _itemRows(match.first);
        }
      });
    } on DioException catch (err) {
      setState(() => error = apiError(err));
    }
  }

  Map<String, dynamic> _attendanceRow(Map<String, dynamic> row) {
    final employee = row['employee'] is Map ? Map<String, dynamic>.from(row['employee'] as Map) : {};
    return {
      'code': employee['code'],
      'name': employee['name'],
      'date': '${row['workDate']}'.split('T').first,
      'in': _time(row['clockIn']),
      'out': _time(row['clockOut']),
      'late': row['lateMinutes'],
      'absent': row['absent'] == true ? 'Тийм' : 'Үгүй',
    };
  }

  Map<String, dynamic> _runRow(Map<String, dynamic> row) {
    final items = DataGrid.mapsOf(row['items']);
    final net = items.fold<double>(0, (sum, item) => sum + (double.tryParse('${item['net']}') ?? 0));
    return {
      'id': row['id'],
      'year': row['year'],
      'month': row['month'],
      'status': row['status'],
      'employees': items.length,
      'net': net.toStringAsFixed(2),
      'raw': row,
    };
  }

  List<Map<String, dynamic>> _itemRows(Map<String, dynamic> run) {
    return DataGrid.mapsOf(run['items']).map((item) {
      final employee = item['employee'] is Map ? Map<String, dynamic>.from(item['employee'] as Map) : {};
      return {
        'code': employee['code'],
        'name': employee['name'],
        'days': item['workedDays'],
        'gross': item['gross'],
        'SI': item['socialEmployee'],
        'PIT': item['pit'],
        'net': item['net'],
      };
    }).toList();
  }

  String _time(dynamic value) {
    if (value == null) {
      return '';
    }
    final text = '$value';
    final parts = text.split('T');
    if (parts.length < 2) {
      return text;
    }
    return parts[1].split('.').first;
  }

  Future<void> _run(Future<void> Function() action, [String? ok]) async {
    try {
      await action();
      if (ok != null) {
        setState(() => message = ok);
      }
      await _load();
    } catch (err) {
      setState(() => error = apiError(err));
    }
  }

  DateTime _today() {
    final now = DateTime.now().toUtc();
    return DateTime.utc(now.year, now.month, now.day);
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(Mn.payroll, style: Theme.of(context).textTheme.headlineSmall),
          TabBar(
            controller: tabs,
            tabs: const [
              Tab(text: 'Ажилтан'),
              Tab(text: 'Цаг бүртгэл'),
              Tab(text: 'Цалин'),
            ],
          ),
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
          if (message != null) Text(message!),
          Expanded(
            child: TabBarView(
              controller: tabs,
              children: [
                _employeesTab(),
                _attendanceTab(),
                _payrollTab(),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _employeesTab() {
    return Column(
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.end,
          children: [
            _field(empCode, 'Код'),
            _field(empName, 'Нэр'),
            _field(empPosition, 'Албан тушаал'),
            _field(empSalary, 'Үндсэн цалин'),
            FilledButton(
              onPressed: () => _run(() async {
                await ref.read(dioProvider).post('/employees', data: {
                  'code': empCode.text,
                  'name': empName.text,
                  'position': empPosition.text,
                  'baseSalary': empSalary.text,
                  'hiredAt': DateTime.now().toIso8601String(),
                });
                empCode.clear();
                empName.clear();
              }, 'Ажилтан нэмлээ'),
              child: const Text(Mn.create),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Expanded(
          child: DataGrid(
            rows: employees,
            columns: const ['code', 'name', 'position', 'baseSalary'],
          ),
        ),
      ],
    );
  }

  Widget _attendanceTab() {
    return Column(
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.end,
          children: [
            SizedBox(
              width: 220,
              child: DropdownButtonFormField<String>(
                key: ValueKey(employeeId),
                isExpanded: true,
                initialValue: employeeId,
                items: [
                  for (final employee in employees)
                    DropdownMenuItem(
                      value: employee['id'] as String,
                      child: Text('${employee['code']} ${employee['name']}'),
                    ),
                ],
                onChanged: (value) => setState(() => employeeId = value),
                decoration: const InputDecoration(labelText: 'Ажилтан'),
              ),
            ),
            FilledButton(
              onPressed: employeeId == null
                  ? null
                  : () => _run(() async {
                        final day = _today();
                        await ref.read(dioProvider).post('/attendance', data: {
                          'employeeId': employeeId,
                          'workDate': day.toIso8601String(),
                          'clockIn': DateTime.now().toIso8601String(),
                          'absent': false,
                        });
                      }, 'Ирц бүртгэлээ'),
              child: const Text('Ирлээ'),
            ),
            FilledButton.tonal(
              onPressed: employeeId == null
                  ? null
                  : () => _run(() async {
                        final day = _today();
                        await ref.read(dioProvider).post('/attendance', data: {
                          'employeeId': employeeId,
                          'workDate': day.toIso8601String(),
                          'clockOut': DateTime.now().toIso8601String(),
                          'absent': false,
                        });
                      }, 'Явц бүртгэлээ'),
              child: const Text('Явлаа'),
            ),
            FilledButton.tonal(
              onPressed: employeeId == null
                  ? null
                  : () => _run(() async {
                        await ref.read(dioProvider).post('/attendance', data: {
                          'employeeId': employeeId,
                          'workDate': _today().toIso8601String(),
                          'absent': true,
                        });
                      }, 'Чөлөө / тасалсан'),
              child: const Text('Тасалсан'),
            ),
          ],
        ),
        const SizedBox(height: 8),
        TextField(
          controller: csv,
          minLines: 2,
          maxLines: 4,
          onChanged: (_) => setState(() {}),
          decoration: const InputDecoration(
            labelText: 'CSV импорт (code,workDate,clockIn,clockOut,lateMinutes,absent)',
          ),
        ),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton(
            onPressed: csv.text.trim().isEmpty
                ? null
                : () => _run(() async {
                      await ref.read(dioProvider).post('/attendance/import', data: {'csv': csv.text});
                    }, 'CSV импорт хийлээ'),
            child: const Text('CSV импорт'),
          ),
        ),
        Expanded(
          child: DataGrid(
            rows: attendance,
            columns: const ['code', 'name', 'date', 'in', 'out', 'late', 'absent'],
          ),
        ),
      ],
    );
  }

  Widget _payrollTab() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 8,
          children: [
            FilledButton(
              onPressed: () => _run(() async {
                final now = DateTime.now();
                await ref.read(dioProvider).post('/payroll', data: {
                  'year': now.year,
                  'month': now.month,
                });
              }, 'Цалингийн хүснэгт үүсгэлээ'),
              child: const Text('Энэ сарын цалин бодох'),
            ),
            IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
          ],
        ),
        const Text('Цалингийн хугацаа'),
        SizedBox(
          height: 220,
          child: DataGrid(
            rows: runs,
            columns: const ['year', 'month', 'status', 'employees', 'net'],
            onRowTap: (row) {
              setState(() {
                selectedRunId = '${row['id']}';
                runItems = _itemRows(Map<String, dynamic>.from(row['raw'] as Map));
              });
            },
            actions: (row) {
              if (row['status'] != 'DRAFT') {
                return const SizedBox.shrink();
              }
              return FilledButton.tonal(
                onPressed: () => _run(() async {
                  await ref.read(dioProvider).post('/payroll/${row['id']}/post');
                }, 'Цалин баталж журнал үүсгэлээ'),
                child: const Text(Mn.post),
              );
            },
          ),
        ),
        const SizedBox(height: 8),
        const Text('Цалингийн мөр'),
        Expanded(
          child: DataGrid(
            rows: runItems,
            columns: const ['code', 'name', 'days', 'gross', 'SI', 'PIT', 'net'],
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
