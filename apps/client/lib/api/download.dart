import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:kaikei_client/api/save_bytes.dart';

Future<String> downloadFile(
  Dio dio,
  String path,
  String filename, {
  Map<String, dynamic>? query,
}) async {
  final response = await dio.get<List<int>>(
    path,
    queryParameters: query,
    options: Options(responseType: ResponseType.bytes),
  );
  return saveBytes(filename, Uint8List.fromList(response.data ?? const []));
}
