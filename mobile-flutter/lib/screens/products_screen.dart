import 'package:flutter/material.dart';

import '../services/api_service.dart';

class ProductsScreen extends StatefulWidget {
  const ProductsScreen({
    super.key,
    required this.api,
    required this.token,
    required this.user,
  });
  final ApiService api;
  final String token;
  final Map<String, dynamic> user;

  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  final _name = TextEditingController();
  final _price = TextEditingController();
  List<Map<String, dynamic>> _products = [];
  Map<String, dynamic>? _stats;
  bool _loading = true;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  @override
  void dispose() {
    _name.dispose();
    _price.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        widget.api.getProducts(widget.token),
        widget.api.getMyStats(widget.token),
      ]);
      if (!mounted) return;
      setState(() {
        _products = results[0] as List<Map<String, dynamic>>;
        _stats = results[1] as Map<String, dynamic>;
      });
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _create() async {
    final name = _name.text.trim();
    final price = _price.text.trim();
    final numericPrice = double.tryParse(price);
    if (name.isEmpty ||
        name.length > 120 ||
        numericPrice == null ||
        numericPrice < 0) {
      setState(
        () => _error =
            'Indica un nombre válido y un precio mayor o igual a cero.',
      );
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.api.createProduct(
        widget.token,
        _name.text.trim(),
        _price.text.trim(),
      );
      _name.clear();
      _price.clear();
      await _refresh();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Producto creado correctamente.')),
        );
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final username = (_stats?['user']?['username'] ?? widget.user['username'])
        .toString();
    final count = (_stats?['product_count'] ?? 0).toString();
    return RefreshIndicator(
      onRefresh: _refresh,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: ListTile(
              leading: const Icon(Icons.person),
              title: Text(
                '$username ($count)',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: const Text('productos creados por ti'),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Crear producto',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _name,
                    textInputAction: TextInputAction.next,
                    maxLength: 120,
                    decoration: const InputDecoration(labelText: 'Nombre'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _price,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: const InputDecoration(labelText: 'Precio'),
                  ),
                  const SizedBox(height: 12),
                  FilledButton(
                    onPressed: _saving ? null : _create,
                    child: Text(_saving ? 'Guardando…' : 'Guardar producto'),
                  ),
                ],
              ),
            ),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Text('$_error', style: const TextStyle(color: Colors.red)),
            ),
          const SizedBox(height: 8),
          const Text(
            'Catálogo',
            style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
          ),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            ),
          if (!_loading && _products.isEmpty)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Text('No hay productos registrados.'),
            ),
          ..._products.map(
            (product) => Card(
              margin: const EdgeInsets.only(top: 8),
              child: ListTile(
                leading: const Icon(Icons.eco_outlined),
                title: Text(product['name'].toString()),
                subtitle: Text('Creado por ${product['creator_username']}'),
                trailing: Text(
                  '\$${product['price']}',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
