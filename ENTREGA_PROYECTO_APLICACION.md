# Matriz técnica de trazabilidad · Proyecto de Aplicación

Este documento relaciona los requisitos funcionales y de integración de la entrega final con el código, los contratos, las pruebas y las evidencias. Los nombres de archivo son relativos a la raíz del repositorio. Las evidencias históricas de Unidad 3 no se consideran evidencia de esta entrega.

## Módulo A — Backend

| Requisito | Módulo/archivo | Endpoint o evento | Implementación | Prueba | Evidencia |
| --- | --- | --- | --- | --- | --- |
| Esquema y persistencia | `db/schema.sql`, `db/migrations/001_create_products.sql` | PostgreSQL | `users`, `products`, `messages`, FK, índices y checks | `npm run db:init`, `npm run test:persistence` | `evidencias/proyecto-aplicacion/pruebas/persistencia-after-restart.json` |
| Evolución segura de U3 | `db/migrations/002_final_application_hardening.sql` | Migración idempotente | `ADD COLUMN IF NOT EXISTS`, default seguro, NOT NULL e índice; sin DROP | `npm run db:init` repetido | `evidencias/proyecto-aplicacion/backend/final-api-results.json` |
| Signup | `backend/src/routes/auth.js`, `backend/src/db.js` | `POST /api/auth/signup` | Valida usuario/password, hash bcrypt, 409 duplicado, rol forzado a `cliente`, no expone hash | `npm run test:backend` | `.../backend/final-api-results.json` → `signup`, `signupDuplicate409`, `signupValidation400` |
| Login unificado | `backend/src/routes/auth.js`, `backend/src/auth.js` | `POST /api/auth/login` | JWT con `sub`, username y rol; contrato `{ token, user }` conservado | `npm run test:backend`, Playwright, Flutter Web | `.../backend/final-api-results.json`, `.../web/playwright-final-results.json`, `.../mobile/flutter-web-final-results.json` |
| Usuario autenticado | `backend/src/auth.js`, `backend/src/routes/auth.js` | `GET /api/auth/me` | JWT validado y usuario reconsultado en PostgreSQL; respuesta pública sin password | `npm run test:backend`, Postman | `.../backend/final-api-results.json` → `jwtProtectedRoutes` |
| Catálogo | `backend/src/routes/products.js`, `backend/src/db.js` | `GET /api/products` | Consulta parametrizada, JOIN real a `users`, `creator_username` | `npm run test:backend`, Playwright, Flutter Web | `.../backend/final-api-results.json`, capturas web/mobile |
| Detalle | `backend/src/routes/products.js`, `backend/src/db.js` | `GET /api/products/:id` | ID positivo validado; 400/404/200 coherentes | `npm run test:backend`, Postman | `.../backend/final-api-results.json` → `productsReadAndStatusCodes` |
| Crear producto | `backend/src/routes/products.js`, `backend/src/db.js` | `POST /api/products` | `created_by` se toma solo de `req.user.id`; campos del cliente se ignoran | `npm run test:backend`, Playwright, Flutter Web | `.../backend/final-api-results.json` → `createUsesJwtAndJoin` |
| Actualizar producto | `backend/src/routes/products.js`, `backend/src/db.js` | `PUT/PATCH /api/products/:id` | Dueño/admin, validación, `created_by` inmutable | `npm run test:backend`, Playwright, Postman | `.../backend/final-api-results.json` → `ownerAndAdminUpdate` |
| Eliminar producto | `backend/src/routes/products.js`, `backend/src/db.js` | `DELETE /api/products/:id` | Dueño/admin, confirmación en web, `204`, `404` si no existe | `npm run test:backend`, Playwright, Postman | `.../backend/final-api-results.json` → `deleteOwnerAdminAndStats` |
| Estadística real | `backend/src/routes/users.js`, `backend/src/db.js` | `GET /api/users/me/stats` | `COUNT(*)` por `created_by` en PostgreSQL | `npm run test:backend`, Playwright, Flutter Web | `.../backend/final-api-results.json` → `statsIncrease`; capturas |
| Demo idempotente | `backend/scripts/seed-demo.mjs`, `backend/src/db.js` | `npm run db:seed:demo` | Admin, cliente y usuarios históricos con `ON CONFLICT DO NOTHING` | Ejecutado antes de las pruebas finales | README y `.../backend/final-api-results.json` |
| Seguridad HTTP | `backend/src/config.js`, `backend/src/server.js`, `backend/src/auth.js` | CORS, Helmet, errores | JWT solo por env, CORS por lista, JSON limitado, respuestas sin stack | `npm run test:backend`, auditoría `rg` | README y matriz de seguridad |

## Módulo B — React

| Requisito | Módulo/archivo | Implementación | Prueba | Evidencia |
| --- | --- | --- | --- | --- |
| Login/signup y sesión | `web-react/src/App.jsx`, `web-react/src/components/Login.jsx` | Formularios accesibles, persistencia local del JWT, validación `/auth/me`, logout | `npm run test:playwright:final`, `npm run build` | `evidencias/proyecto-aplicacion/web/01-login.png`, `02-signup.png` |
| Catálogo y trazabilidad | `web-react/src/components/Products.jsx` | Nombre, precio, creador real y `NombreUsuario (N)` | Playwright final | `03-catalogo-contador-antes.png` |
| CRUD propio/admin | `Products.jsx` | Crear, editar, eliminar, estado pendiente, confirmación `window.confirm` | Playwright final y backend final | `04-producto-creado-contador-despues.png`, `05-producto-editado.png`, `06-producto-eliminado.png` |
| Chat | `web-react/src/components/Chat.jsx` | Handshake JWT, historial, conexión, envío y errores | Playwright final | `07-chat-historial.png`, `08-chat-tiempo-real-envia.png`, `09-chat-tiempo-real-recibe.png`, `10-chat-historial-reconexion.png` |
| Responsive/accesibilidad | `web-react/src/styles.css`, componentes | Labels, botones identificables, foco visible, estados y breakpoints 700/900 px | Build y revisión Playwright 1440×900; comprobación estática para 390/768 | Capturas web y CSS |

## Módulo C — Flutter

| Requisito | Módulo/archivo | Implementación | Prueba | Evidencia |
| --- | --- | --- | --- | --- |
| Login/signup | `mobile-flutter/lib/screens/login_screen.dart`, `services/api_service.dart` | Mismo backend, rol público cliente, validación y feedback | `flutter test`, Flutter Web final, integration Android | `evidencias/proyecto-aplicacion/mobile/01-flutter-web-login.png`, `mobile/android/01-login.png` |
| JWT/sesión/logout | `main.dart`, `session_storage.dart` | `shared_preferences`, `/auth/me` al restaurar, limpieza al salir | `flutter analyze`, `flutter test`, Flutter Web | `.../mobile/flutter-web-final-results.json` |
| Catálogo/creador/contador | `screens/products_screen.dart` | HTTP, `creator_username`, `Nombre (N)`, refresco desde PostgreSQL | Flutter Web final; integration Android | `02-flutter-web-catalogo-creador-contador.png`, `03-flutter-web-producto-contador-despues.png` |
| Creación móvil | `screens/products_screen.dart`, `services/api_service.dart` | Validación, POST, refresco inmediato y SnackBar | Flutter Web final; integration Android | `03-flutter-web-producto-contador-despues.png` |
| Chat único | `screens/chat_screen.dart`, `services/socket_service.dart` | JWT en handshake, `messages`, `new-message`, estado de conexión, errores | Flutter Web final; integration Android | `04-flutter-web-chat.png` |
| Responsive/robustez | `main.dart`, pantallas | Material 3, SafeArea, contenido desplazable, objetivos táctiles y no overflow en widget test | `dart format .`, `flutter analyze`, `flutter test`, `flutter build web` | Logs de comandos; no se declaran tamaños manuales no capturados |
| Android | `mobile-flutter/android/app/src/main/AndroidManifest.xml`, `mobile-flutter/integration_test/proyecto_aplicacion_flow_test.dart` | PASS en AVD `Medium_Phone_API_36.1`; INTERNET y `API_BASE_URL` por `--dart-define`; device detectado realmente | `flutter devices`, `adb devices`, `flutter test integration_test/proyecto_aplicacion_flow_test.dart -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:3000` | `evidencias/proyecto-aplicacion/mobile/android/01-login.png`, `02-catalogo-creador.png`, `03-contador-antes.png`, `04-producto-creado-contador-despues.png`, `05-chat-historial.png`, `06-chat-envio.png`, `07-chat-recepcion.png`; `integration-test-android-final.log` y `test-last10-android.log` |

## Reglas de integración

| Regla | Evidencia técnica |
| --- | --- |
| Web y móvil comparten una sola autenticación | Ambos usan `/api/auth/signup`, `/api/auth/login`, `/api/auth/me`; no hay credenciales móviles separadas |
| Web y móvil comparten el mismo chat | Ambos consumen el Socket.IO creado en `backend/src/server.js`; no existe servidor móvil alterno |
| Últimos 10 cronológicos | `getRecentMessages()` usa `DESC + LIMIT` y `reverse()`; backend final y Playwright verifican longitud 10 y reconexión |
| Persistencia tras reinicio | `backend/scripts/persistence-final.mjs` arranca/detiene/rearranca un proceso en puerto 3001 con el mismo PostgreSQL y consulta producto/API/historial |
| Datos de prueba identificables | Scripts usan prefijos timestamp y limpian productos/usuarios de test; el mensaje Playwright queda como evidencia académica de chat |
| No romper U3 | Renombres rastreados, contratos de login/chat conservados, regresiones `npm run test:e2e`, `npm run test:last10`, build React y tests Flutter base ejecutados |

## Entrega final

| Elemento | Archivo/comando | Resultado esperado |
| --- | --- | --- |
| Reproducción | `README.md` | Instalación, Docker, env, seed, ejecución, tests, Android y solución de problemas |
| Colección | `postman/EcoHome-Proyecto-Aplicacion.postman_collection.json` | Auth, products, stats, no token, validaciones y caso ajeno; tokens temporales |
| Evidencias | `evidencias/proyecto-aplicacion/` | JSON, logs y capturas generadas por ejecuciones reales |
| Validación backend | `npm run test:backend`, `npm run test:persistence` | PASS con limpieza de datos controlados |
| BD limpia reproducible | `evidencias/proyecto-aplicacion/pruebas/clean-database-reproducibility.txt` | INIT, migraciones, seed y `test:backend`/`test:products`/`test:last10` PASS en BD temporal aislada; BD eliminada al finalizar |
| Validación web | `npm run test:playwright:final`, `npm run build` | PASS y build de producción |
| Validación Flutter | `dart format .`, `flutter analyze`, `flutter test`, `flutter build web` | Sin warnings/errors relacionados |
| APK | `flutter build apk --release` | PASS release; `mobile-flutter/build/app/outputs/flutter-apk/app-release.apk`; SHA-256 `9a5ea18a3c9c67c8e5eb2dc50132e37986cbdfe6621768736511bf10bd354325` | `evidencias/proyecto-aplicacion/mobile/flutter-build-apk-release-final.log`, `apk-sha256-final.txt` |
| Control Git | `git diff --check`, `git status --short` | Sin errores de whitespace; sin commit/push/merge |

## Seguridad y códigos HTTP

- Contraseñas solo como hash bcrypt en `users.password_hash`; ninguna respuesta pública contiene ese campo.
- `JWT_SECRET` es obligatorio desde `backend/.env`; el archivo está ignorado y el ejemplo no contiene un secreto personal.
- SQL usa parámetros `$1`, `$2`, etc. Las rutas de edición/eliminación validan identidad y rol.
- Signup público fuerza `cliente`; `admin` solo se obtiene mediante seed académico.
- HTTP: `200`, `201`, `204`, `400`, `401`, `403`, `404`, `409` según el caso documentado.

## Estado final de evidencia Android

La integración Android quedó en PASS sobre `Medium_Phone_API_36.1` (`emulator-5554`), con login, catálogo, creador, contador, chat, historial y recepción en tiempo real. Las siete capturas y los dos logs finales se encuentran en `evidencias/proyecto-aplicacion/mobile/android/`; no se utilizan capturas de `evidencias/unidad3/`.
