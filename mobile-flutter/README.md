# EcoHome Store · Flutter

Cliente Flutter del Proyecto de Aplicación. Usa la misma autenticación JWT, API HTTP y Socket.IO que `web-react`; no contiene un servidor independiente ni una base de datos local como fuente de verdad.

## Ejecutar

```bash
flutter pub get
flutter run --dart-define=API_BASE_URL=http://localhost:3000
```

En Android Emulator:

```bash
flutter devices
adb devices
flutter run -d <DEVICE_ID> --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

`API_BASE_URL` tiene un valor local por defecto para desarrollo, pero se puede cambiar con `--dart-define`. El permiso `INTERNET` se conserva en `android/app/src/main/AndroidManifest.xml`.

## Alcance funcional

- signup y login contra `/api/auth/signup` y `/api/auth/login`;
- sesión persistida en `shared_preferences` y validada mediante `/api/auth/me`;
- logout;
- catálogo HTTP con `creator_username`;
- contador `Nombre (N)` desde `/api/users/me/stats`;
- creación de producto y actualización inmediata desde PostgreSQL;
- chat Socket.IO con JWT, historial de últimos 10, `new-message` y errores;
- estados de carga, error, conexión y controles deshabilitados durante acciones pendientes.

## Validación

Desde esta carpeta:

```bash
dart format .
flutter analyze
flutter test
flutter build web
flutter test integration_test/proyecto_aplicacion_flow_test.dart -d <DEVICE_ID> --dart-define=API_BASE_URL=http://10.0.2.2:3000
flutter build apk --release
```

La prueba de integración necesita un dispositivo real/emulado disponible. Las capturas nuevas y los resultados de Flutter Web se guardan en `../evidencias/proyecto-aplicacion/mobile/`; no se reutilizan las capturas de Unidad 3.
