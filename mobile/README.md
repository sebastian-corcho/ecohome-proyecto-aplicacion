# EcoHome Mobile · Unidad 3

Cliente Flutter que reutiliza el backend de EcoHome Store. Incluye login contra `/api/auth/login`, persistencia local del JWT, catálogo y estadísticas de productos, y chat Socket.IO con el mismo `auth.token` de React.

```bash
flutter pub get
flutter analyze
flutter test
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

Para un dispositivo físico sustituye la URL por la IP LAN del equipo que ejecuta Express. Para Web usa `flutter run -d chrome --web-port 5200 --dart-define=API_BASE_URL=http://localhost:3000`.
