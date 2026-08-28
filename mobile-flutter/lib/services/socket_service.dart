import 'dart:async';

import 'package:socket_io_client/socket_io_client.dart' as io;

class ChatSocketService {
  ChatSocketService({required this.baseUrl, required this.token});
  final String baseUrl;
  final String token;
  final history = StreamController<List<Map<String, dynamic>>>.broadcast();
  final messages = StreamController<Map<String, dynamic>>.broadcast();
  final errors = StreamController<String>.broadcast();
  final connection = StreamController<bool>.broadcast();
  io.Socket? _socket;

  void connect() {
    _socket = io.io(
      baseUrl,
      io.OptionBuilder()
          .setTransports(['websocket', 'polling'])
          .setAuth({'token': token})
          .disableAutoConnect()
          .build(),
    );
    _socket!
      ..on('connect', (_) => connection.add(true))
      ..on('disconnect', (_) => connection.add(false))
      ..on('messages', (data) {
        final list = List<Map<String, dynamic>>.from(
          (data as List).map((item) => Map<String, dynamic>.from(item as Map)),
        );
        history.add(list);
      })
      ..on(
        'new-message',
        (data) => messages.add(Map<String, dynamic>.from(data as Map)),
      )
      ..on('connect_error', (error) => errors.add(error.toString()))
      ..connect();
  }

  Future<bool> sendMessage(String text) async {
    if (_socket?.connected != true) return false;
    final completer = Completer<bool>();
    _socket?.emitWithAck(
      'new-message',
      {'text': text},
      ack: (data) {
        final response = data is Map
            ? Map<String, dynamic>.from(data)
            : <String, dynamic>{};
        if (!completer.isCompleted) completer.complete(response['ok'] == true);
      },
    );
    return completer.future.timeout(
      const Duration(seconds: 6),
      onTimeout: () => false,
    );
  }

  void dispose() {
    _socket?.disconnect();
    _socket?.dispose();
    history.close();
    messages.close();
    errors.close();
    connection.close();
  }
}
