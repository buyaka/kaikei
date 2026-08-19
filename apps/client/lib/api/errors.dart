import 'package:dio/dio.dart';

const _messages = {
  'Journal amount must be greater than zero': 'Дүн 0-ээс их байх ёстой',
  'Journal must have at least two lines': 'Хамгийн багадаа хоёр мөр оруулна уу',
  'Branch is required': 'Салбар шаардлагатай',
  'Cannot delete: record is in use': 'Устгах боломжгүй: холбоотой бичлэг байна',
};

String apiError(Object err) {
  if (err is DioException) {
    final data = err.response?.data;
    if (data is Map) {
      final message = data['message'];
      if (message is List) {
        return message.map((item) => _localize('$item')).join('\n');
      }
      if (message is String && message.isNotEmpty) {
        return _localize(message);
      }
    }
    if (err.type == DioExceptionType.connectionError ||
        err.type == DioExceptionType.connectionTimeout) {
      return 'Серверт холбогдож чадсангүй';
    }
  }
  return _localize('$err');
}

String _localize(String message) {
  for (final entry in _messages.entries) {
    if (message.contains(entry.key)) {
      return entry.value;
    }
  }
  if (message.contains('Unbalanced journal')) {
    return 'Дебет кредит тэнцэх ёстой';
  }
  return message;
}
