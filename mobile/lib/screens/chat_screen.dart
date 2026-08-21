import 'dart:async';

import 'package:flutter/material.dart';

import '../services/socket_service.dart';

class ChatScreen extends StatefulWidget {
  const ChatScreen({
    super.key,
    required this.baseUrl,
    required this.token,
    required this.user,
  });
  final String baseUrl;
  final String token;
  final Map<String, dynamic> user;

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  late final ChatSocketService _chat;
  final _text = TextEditingController();
  List<Map<String, dynamic>> _messages = [];
  String? _error;
  bool _sending = false;
  StreamSubscription? _historySubscription;
  StreamSubscription? _messageSubscription;
  StreamSubscription? _errorSubscription;

  @override
  void initState() {
    super.initState();
    _chat = ChatSocketService(baseUrl: widget.baseUrl, token: widget.token);
    _historySubscription = _chat.history.stream.listen((history) {
      if (mounted) setState(() => _messages = history);
    });
    _messageSubscription = _chat.messages.stream.listen((message) {
      if (mounted) setState(() => _messages = [..._messages, message]);
    });
    _errorSubscription = _chat.errors.stream.listen((error) {
      if (mounted) setState(() => _error = error);
    });
    _chat.connect();
  }

  @override
  void dispose() {
    _historySubscription?.cancel();
    _messageSubscription?.cancel();
    _errorSubscription?.cancel();
    _text.dispose();
    _chat.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final value = _text.text.trim();
    if (value.isEmpty || _sending) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    final ok = await _chat.sendMessage(value);
    if (!mounted) return;
    setState(() {
      _sending = false;
      if (ok) {
        _text.clear();
      } else {
        _error = 'No se pudo enviar el mensaje';
      }
    });
  }

  @override
  Widget build(BuildContext context) => Column(
    children: [
      ListTile(
        leading: const Icon(Icons.forum),
        title: const Text('Chat interno'),
        subtitle: Text(_error ?? 'Historial y mensajes mediante Socket.IO'),
      ),
      if (_error != null)
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Text(_error!, style: const TextStyle(color: Colors.red)),
        ),
      Expanded(
        child: ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: _messages.length,
          itemBuilder: (context, index) {
            final message = _messages[index];
            final own = '${message['user_id']}' == '${widget.user['id']}';
            return Align(
              alignment: own ? Alignment.centerRight : Alignment.centerLeft,
              child: Card(
                color: own ? Colors.lightGreen.shade100 : null,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        own ? 'Tú' : '${message['username']}',
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 4),
                      Text('${message['text']}'),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
      SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _text,
                  maxLength: 1000,
                  decoration: const InputDecoration(
                    hintText: 'Escribe un mensaje',
                  ),
                ),
              ),
              IconButton(
                tooltip: 'Enviar mensaje',
                onPressed: _sending ? null : _send,
                icon: const Icon(Icons.send),
              ),
            ],
          ),
        ),
      ),
    ],
  );
}
