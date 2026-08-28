import 'package:flutter/material.dart';

import '../services/api_service.dart';
import 'chat_screen.dart';
import 'products_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({
    super.key,
    required this.api,
    required this.token,
    required this.user,
    required this.onLogout,
  });
  final ApiService api;
  final String token;
  final Map<String, dynamic> user;
  final Future<void> Function() onLogout;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final screens = [
      ProductsScreen(api: widget.api, token: widget.token, user: widget.user),
      ChatScreen(
        baseUrl: widget.api.baseUrl,
        token: widget.token,
        user: widget.user,
      ),
    ];
    return Scaffold(
      appBar: AppBar(
        title: Text(_index == 0 ? 'Catálogo' : 'Chat interno'),
        centerTitle: false,
        actions: [
          if (_index == 0)
            IconButton(
              tooltip: 'Chat',
              onPressed: () => setState(() => _index = 1),
              icon: const Icon(Icons.forum_outlined),
            ),
          if (_index == 1)
            IconButton(
              tooltip: 'Productos',
              onPressed: () => setState(() => _index = 0),
              icon: const Icon(Icons.inventory_2_outlined),
            ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Center(
              child: Text(
                '${widget.user['username']}',
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ),
          IconButton(
            tooltip: 'Cerrar sesión',
            onPressed: widget.onLogout,
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      body: IndexedStack(index: _index, children: screens),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (index) => setState(() => _index = index),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.inventory_2_outlined),
            selectedIcon: Icon(Icons.inventory_2),
            label: 'Productos',
          ),
          NavigationDestination(
            icon: Icon(Icons.forum_outlined),
            selectedIcon: Icon(Icons.forum),
            label: 'Chat',
          ),
        ],
      ),
    );
  }
}
