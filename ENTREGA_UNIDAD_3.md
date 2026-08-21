# Entrega Unidad 3

## Actividad 1 · Integración Flutter

- Archivos: `mobile/lib/main.dart`, `mobile/lib/screens/login_screen.dart`, `mobile/lib/screens/products_screen.dart`, `mobile/lib/screens/chat_screen.dart`, `mobile/lib/services/api_service.dart`, `mobile/lib/services/session_storage.dart`, `mobile/lib/services/socket_service.dart`.
- Contratos: `POST /api/auth/login`, `GET/POST /api/products`, `GET /api/users/me/stats` y el Socket.IO existente con `auth.token`, `messages` y `new-message`.
- Pruebas: `flutter analyze`, `flutter test`, `flutter test integration_test/unidad3_flow_test.dart -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:3000`, `flutter build web`, `FLUTTER_APP_URL=http://localhost:5201 npm run test:flutter:web`.
- Evidencia Web: `evidencias/unidad3/flutter/`; resultado PASS en `flutter-web-unidad3-results.json`.
- Evidencia Android: `evidencias/unidad3/flutter/android/`, ejecutada en `Medium_Phone_API_36.1` (Android 16/API 36.1, `emulator-5554`) usando `API_BASE_URL=http://10.0.2.2:3000`.
- El flujo Android demostró login, catálogo, `creator_username`, `N → N+1` sin reinicio, Chat Socket.IO con JWT, envío/recepción propia y recepción externa desde Node autenticado como `logistica`.

## Actividad 2 · Trazabilidad

- Archivos: `backend/db/schema.sql`, `backend/db/migrations/001_create_products.sql`, `backend/src/db.js`, `backend/src/routes/products.js`, `backend/src/routes/users.js`, `backend/src/server.js`.
- Prueba: `npm run test:products`.
- Evidencia: `evidencias/unidad3/pruebas/products-e2e-results.json`.
- Verificación: el producto se inserta con `req.user.id`; el intento de enviar `created_by` de otro usuario se ignora; el listado usa JOIN con `users`.

## Actividad 3 · React y Flutter sincronizados

- React: `frontend/src/App.jsx`, `frontend/src/components/Products.jsx`, `frontend/src/components/Chat.jsx`, `frontend/src/styles.css`.
- Flutter: `mobile/lib/screens/products_screen.dart` y `mobile/lib/services/api_service.dart`.
- Pruebas: `npm run test:playwright:unidad3` y `mobile/integration_test/unidad3_flow_test.dart`.
- Evidencia React: `evidencias/unidad3/react/`.
- Evidencia Flutter Android: `evidencias/unidad3/flutter/android/`.
- Contador: ambas interfaces consumen `GET /api/users/me/stats` y refrescan productos/stats después de crear; no usan el contador fijo del sidebar.

## Regresión de Unidad 2

- `npm run test:e2e`: PASS.
- `npm run test:playwright`: PASS.
- `POST /api/auth/login`, `/api/auth/me`, `/api/messages`, el handshake JWT y los eventos `messages`/`new-message` no se sustituyeron.

## Estado de entrega

El backend, React, Flutter Web y Flutter Android Emulator quedaron validados con
las pruebas y evidencias indicadas. La rama queda `GO PARA REVISIÓN FINAL`, sin
commit, push ni merge realizados.
