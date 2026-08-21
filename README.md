# EcoHome Store · Caso práctico Unidad 3

Extensión multiplataforma del chat de la Unidad 2. React y Flutter consumen el mismo backend Express, PostgreSQL, JWT y Socket.IO. Se conservan los contratos de autenticación y chat existentes.

## Arquitectura

- `frontend/`: React + Vite; login, catálogo trazable, estadísticas y chat Socket.IO.
- `mobile/`: Flutter; login persistente, catálogo, estadísticas y chat Socket.IO.
- `backend/`: Express 5, PostgreSQL mediante `pg`, JWT y Socket.IO.
- `backend/db/schema.sql`: esquema idempotente para una instalación nueva.
- `backend/db/migrations/001_create_products.sql`: evolución idempotente de una base de Unidad 2.
- `evidencias/unidad3/`: resultados y capturas generados para esta unidad. Las carpetas `evidence/` y `evidencias/` en su raíz conservan la trazabilidad histórica de Unidad 2.

## Requisitos e instalación limpia

Node.js 20+, npm, Docker Desktop y Flutter estable. En macOS/Linux:

```bash
npm run install:all
cp backend/.env.example backend/.env
npm run db:up
npm run db:init
```

`install:all` instala ahora también las dependencias de la raíz, necesarias para Playwright y los scripts de evidencia. No se versionan `node_modules`, `.dart_tool`, `build`, `dist` ni secretos.

## Ejecución

En terminales separadas:

```bash
npm run dev:backend
npm run dev:frontend
```

React queda en `http://localhost:5173`. El backend queda en `http://localhost:3000`; `/health` devuelve su estado.

### Flutter

```bash
cd mobile
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

- Android Emulator: `10.0.2.2` apunta al host.
- Dispositivo físico: usar `http://IP_LAN_DEL_MAC:3000` y ejecutar el backend en la misma red.
- Flutter Web: `flutter run -d chrome --web-port 5200 --dart-define=API_BASE_URL=http://localhost:3000`.
- El valor también puede cambiarse en cada ejecución con `--dart-define`; no hay IP personal fija en el código.

## Usuarios demo

| Usuario | Contraseña | Rol |
| --- | --- | --- |
| `ventas` | `ventas123` | `ventas` |
| `logistica` | `logistica123` | `logistica` |
| `soporte` | `soporte123` | `soporte` |

## Contratos HTTP y JWT

Se mantienen los contratos de Unidad 2:

- `POST /api/auth/login` → `{ token, user }`.
- `GET /api/auth/me` con `Authorization: Bearer <JWT>`.
- `GET /api/messages?limit=10` con JWT → `{ messages, count }`.
- Socket.IO con `auth: { token }`, evento inicial `messages`, evento persistente `new-message` y formato histórico sin cambios.

Contratos añadidos:

- `GET /api/products` protegido → `{ products, count }`. Cada elemento contiene `id`, `name`, `price`, `created_by`, `creator_username` y `created_at`.
- `POST /api/products` protegido, body permitido `{ name, price }` → `201 { product }`. El servidor ignora `created_by`, `creator_username` y `user_id` del body y usa exclusivamente `req.user.id`.
- `GET /api/users/me/stats` protegido → `{ user: { id, username, role }, product_count }`. El contador se calcula con `COUNT(*)` en PostgreSQL.

El JWT contiene `sub` con el `users.id`, además de `username`, `role`, `iat` y `exp`. El middleware vuelve a consultar `users` antes de autorizar.

## Base de datos

`users` conserva sus claves y usuarios demo; `messages.user_id` continúa referenciando `users.id` con `ON DELETE RESTRICT`. `products` contiene `id BIGSERIAL`, `name`, `price NUMERIC(12,2)`, `created_by BIGINT NOT NULL` como FK a `users.id` con `ON DELETE RESTRICT` y `created_at`. Hay índices para `created_by` y orden temporal. La inicialización aplica `schema.sql` y las migraciones sin borrar datos existentes.

## Pruebas reproducibles

Con PostgreSQL y backend activos:

```bash
npm run test:products
npm run test:e2e
npm run test:last10
npm run test:playwright
npm run test:playwright:unidad3
npm run build
cd mobile && flutter analyze && flutter test && flutter test integration_test/unidad3_flow_test.dart -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:3000 && flutter build web
```

La prueba `test:products` valida login de dos usuarios, asociación por JWT, spoof de `created_by`, JOIN de creadores, contador `N → N+1`, ausencia de JWT y datos inválidos. `test:e2e` y `test:playwright` son las regresiones del chat de Unidad 2.

Para servir el build web Flutter y ejecutar la prueba automatizada disponible:

```bash
cd mobile
flutter build web
python3 -m http.server 5201 --directory build/web
cd ..
FLUTTER_APP_URL=http://localhost:5201 npm run test:flutter:web
```

Para validar Flutter en Android Emulator:

```bash
cd mobile
flutter test integration_test/unidad3_flow_test.dart -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:3000
flutter run -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

La validación real se ejecutó en el AVD `Medium_Phone_API_36.1` (Android 16,
API 36.1, device ID `emulator-5554`). Las capturas están en
`evidencias/unidad3/flutter/android/`: login, catálogo/creador, contador antes y
después, Chat conectado, envío, recepción propia y recepción externa desde un
cliente Node autenticado como `logistica`.

## Reproducción de las actividades

1. Iniciar sesión en React o Flutter.
2. Abrir Productos y comprobar `Nombre (N)`, catálogo y creador.
3. Crear un producto; la lista y el contador se vuelven a consultar sin recargar la página.
4. Abrir Chat y enviar un mensaje; el mismo JWT se utiliza en el handshake Socket.IO.
5. Ejecutar las pruebas anteriores y revisar los JSON en `evidencias/unidad3/`.

## Limitaciones conocidas reales

- La prueba widget de Flutter es local y no sustituye una prueba de dispositivo contra el backend.
- Flutter Web y Flutter Android Emulator quedaron validados funcionalmente. En Web la automatización usa la etiqueta semántica del botón de envío y espera el handshake Socket.IO antes de enviar; el resultado PASS queda en `evidencias/unidad3/flutter/flutter-web-unidad3-results.json`.
- Android Emulator usa `http://10.0.2.2:3000` mediante `--dart-define=API_BASE_URL`; no se hardcodeó esa dirección en Flutter.
- El secreto JWT por defecto es únicamente académico/local; debe reemplazarse mediante `backend/.env` en cualquier entorno real.

La documentación histórica de Unidad 2 permanece en `INFORME_TECNICO.md` y en las evidencias originales; este README documenta la evolución de Unidad 3.
