import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

String defaultApiBase() {
  const fromEnv = String.fromEnvironment('API_BASE_URL');
  if (fromEnv.isNotEmpty) {
    return fromEnv;
  }
  return 'http://localhost:3000';
}

class Session {
  Session({required this.token, required this.user});

  final String token;
  final Map<String, dynamic> user;
}

final sessionProvider = StateProvider<Session?>((ref) => null);

final dioProvider = Provider<Dio>((ref) {
  final dio = Dio(
    BaseOptions(
      baseUrl: '${defaultApiBase()}/api',
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 20),
    ),
  );
  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (options, handler) {
        final session = ref.read(sessionProvider);
        if (session != null) {
          options.headers['Authorization'] = 'Bearer ${session.token}';
        }
        handler.next(options);
      },
    ),
  );
  return dio;
});
