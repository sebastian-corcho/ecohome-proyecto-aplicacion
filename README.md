# EcoHome Store · Entrega final del Proyecto de Aplicación

Aplicación multiplataforma académica para catálogo trazable y comunicación interna en tiempo real. Web React y Flutter consumen el mismo backend Express, la misma base PostgreSQL y el mismo servidor Socket.IO. La entrega se trabaja en la rama `feature/proyecto-aplicacion-final`; no requiere ni realiza push, merge o publicación.

## Objetivo y arquitectura

- **Backend:** Express 5, PostgreSQL, `pg`, JWT, `bcryptjs`, Helmet, CORS y Socket.IO.
- **Web:** React 19 + Vite en `web-react/`.
- **Móvil:** Flutter Material 3 en `mobile-flutter/`.
- **Persistencia:** `db/schema.sql` es la fuente canónica; `db/migrations/` contiene evoluciones idempotentes para bases nuevas o heredadas.
- **Autenticación única:** web y móvil usan los endpoints `/api/auth/signup`, `/api/auth/login` y los mismos JWT.
- **Chat único:** React y Flutter se conectan al mismo Socket.IO integrado al backend.

## Estructura

```text
.
├── backend/
│   ├── src/
│   │   ├── auth.js
│   │   ├── db.js
│   │   ├── server.js
│   │   └── routes/             # auth, products, messages, users
│   └── scripts/                # seed y pruebas reproducibles
├── web-react/
├── mobile-flutter/
├── db/
│   ├── schema.sql
│   └── migrations/
├── postman/
├── scripts/                    # Playwright y validación Flutter Web
├── evidencias/proyecto-aplicacion/
└── ENTREGA_PROYECTO_APLICACION.md
```

Las carpetas `evidence/` y `evidencias/unidad3/` son históricas y no se reutilizan como evidencia de esta entrega. Todas las nuevas evidencias se guardan exclusivamente en `evidencias/proyecto-aplicacion/`.

## Requisitos

Node.js 20 o superior, npm, Docker Desktop y Flutter estable con Android SDK si se desea ejecutar el emulador. Las comprobaciones realizadas usaron Node 24.11.1 y Flutter 3.41.9.

## Instalación limpia

```bash
npm run install:all
cp backend/.env.example backend/.env
npm run db:up
npm run db:init
npm run db:seed:demo
```

`db:init` aplica `db/schema.sql` y todas las migraciones sin `DROP`. `db:seed:demo` usa `ON CONFLICT DO NOTHING`, por lo que puede repetirse. En una base que ya venía de Unidad 3 se conserva `users`, `messages`, `products` y sus filas; la migración `002_final_application_hardening.sql` es idempotente.

## Variables de entorno

Copiar `backend/.env.example` a `backend/.env` y adaptar valores locales:

```dotenv
PORT=3000
DATABASE_URL=postgresql://ecohome:ecohome_dev@localhost:5432/ecohome
JWT_SECRET=replace-with-a-local-secret-of-at-least-32-chars
JWT_EXPIRES_IN=8h
FRONTEND_ORIGIN=http://localhost:5173,http://127.0.0.1:5173,http://localhost:5200,http://127.0.0.1:5200,http://localhost:5201,http://127.0.0.1:5201
```

`JWT_SECRET` solo se lee del entorno; no hay secreto JWT en el código ni en la colección Postman. `.env`, tokens y artefactos locales están ignorados por Git.

## Ejecución

En terminales separadas:

```bash
npm run dev:backend
npm run dev:web
```

- API y Socket.IO: `http://localhost:3000`.
- React: `http://localhost:5173`.
- Salud: `GET http://localhost:3000/health`.

### Flutter

```bash
cd mobile-flutter
flutter pub get
flutter run --dart-define=API_BASE_URL=http://localhost:3000
```

Para Android Emulator, el host se publica como `10.0.2.2`:

```bash
flutter devices
adb devices
flutter run -d <DEVICE_ID> --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

La aplicación no hardcodea `10.0.2.2`; `API_BASE_URL` se configura con `--dart-define`. El permiso `INTERNET` está en `mobile-flutter/android/app/src/main/AndroidManifest.xml`.

Para Flutter Web:

```bash
flutter build web
python3 -m http.server 5201 --directory build/web
```

El build debe generarse con `--dart-define=API_BASE_URL=http://localhost:3000` si se utiliza otra URL distinta de la predeterminada.

## Usuarios demo académicos

Estas contraseñas son exclusivamente de demostración local y no corresponden a personas ni servicios reales:

| Usuario | Contraseña demo | Rol | Uso |
| --- | --- | --- | --- |
| `admin` | `AdminDemo2026!` | `admin` | probar actualización y eliminación administrativa |
| `cliente` | `ClienteDemo2026!` | `cliente` | usuario normal de web/móvil |
| `ventas` | `ventas123` | `ventas` | compatibilidad con Unidad 3 |
| `logistica` | `logistica123` | `logistica` | compatibilidad con chat de Unidad 3 |
| `soporte` | `soporte123` | `soporte` | compatibilidad histórica |

El signup público siempre asigna `cliente`. Un `role: admin` enviado por el cliente se ignora; no existe escalación de privilegios desde signup.

## API HTTP

Todas las rutas indicadas como protegidas requieren `Authorization: Bearer <JWT>`.

| Método | Ruta | Protección | Resultado |
| --- | --- | --- | --- |
| POST | `/api/auth/signup` | pública | `201 { token, user }`; usuario validado, hash bcrypt y rol `cliente` |
| POST | `/api/auth/login` | pública | `200 { token, user }`; contrato conservado |
| GET | `/api/auth/me` | JWT | usuario autenticado sin hash |
| GET | `/api/products` | JWT | catálogo con `creator_username` real por JOIN |
| GET | `/api/products/:id` | JWT | detalle; `400` id inválido o `404` inexistente |
| POST | `/api/products` | JWT | `201`; `created_by` proviene exclusivamente de `req.user.id` |
| PUT/PATCH | `/api/products/:id` | JWT + dueño/admin | `200`; `created_by` no cambia |
| DELETE | `/api/products/:id` | JWT + dueño/admin | `204`; `404` inexistente, `403` ajeno |
| GET | `/api/users/me/stats` | JWT | `200 { user, product_count }`, calculado con `COUNT(*)` en PostgreSQL |
| GET | `/api/messages?limit=10` | JWT | historial persistido, máximo 50 y orden cronológico |

Códigos usados: `200` consulta/actualización, `201` creación, `204` eliminación, `400` validación/id, `401` no autenticado, `403` no autorizado, `404` inexistente y `409` username duplicado.

## Productos, trazabilidad y autorización

La tabla `products` conserva `created_by BIGINT NOT NULL` como FK a `users(id)` con `ON DELETE RESTRICT`. El backend hace JOIN a `users` para devolver `creator_username`; el cliente nunca puede definir ese campo. El creador puede editar/eliminar su producto y `admin` puede administrar cualquiera. Otro cliente recibe `403`. El contador `NombreUsuario (N)` o `Nombre (N)` siempre procede de `GET /api/users/me/stats` y se vuelve a consultar después de crear/eliminar.

## Socket.IO

React y Flutter usan el mismo servidor integrado en `http://localhost:3000` y envían el JWT durante el handshake (`auth: { token }`). Un JWT ausente o inválido provoca rechazo de conexión. Al conectar se consulta PostgreSQL con `ORDER BY created_at DESC, id DESC LIMIT 10` y se invierte el resultado antes de emitir exactamente los últimos 10 en orden cronológico mediante:

- `messages`: historial inicial.
- `new-message`: mensaje nuevo después de insertarlo en PostgreSQL; se emite por broadcast real a todos los clientes.
- `chat-error`: error de carga o validación del chat.

## Postman

Importar `postman/EcoHome-Proyecto-Aplicacion.postman_collection.json` y, opcionalmente, `postman/EcoHome-Local.postman_environment.json`. Ejecutar primero la carpeta Auth y después Products. Los tests guardan tokens temporales en variables y cubren signup, login, auth/me, lista/detalle/crear/actualizar/eliminar, stats, entrada inválida, ausencia de token y modificación ajena. No hay tokens permanentes.

## Pruebas reproducibles

Con PostgreSQL, `db:seed:demo`, backend y, cuando corresponda, Vite activos:

```bash
npm run test:backend
npm run test:persistence
npm run test:e2e
npm run test:last10
npm run test:playwright:final
npm run build
cd mobile-flutter
flutter analyze
flutter test
flutter build web
```

`test:backend` crea datos únicos, no depende de mensajes previos y los limpia al terminar; por ello es reproducible tanto en una BD vacía como en una BD poblada. `test:persistence` crea un producto y un mensaje, detiene y reinicia un proceso backend sobre el mismo PostgreSQL, consulta ambos y limpia después. `test:e2e` y `test:last10` son regresiones del chat; `test:last10` limpia sus marcadores únicos al finalizar. La prueba Playwright final crea y elimina su producto, pero conserva su mensaje académico como evidencia de chat persistido.

Para ejecutar Flutter Web automatizado con evidencia:

```bash
cd mobile-flutter
flutter build web
python3 -m http.server 5201 --directory build/web
cd ..
npm run test:flutter:web:final
```

Para Android se debe detectar el dispositivo real con `flutter devices` y `adb devices`; no se debe asumir `emulator-5554`. La ejecución final se realizó en el AVD `Medium_Phone_API_36.1` y quedó documentada en `evidencias/proyecto-aplicacion/mobile/android/integration-test-android-final.log`.

## Evidencia y persistencia

Las pruebas escriben resultados JSON en `evidencias/proyecto-aplicacion/backend/`, `.../pruebas/`, `.../web/` y `.../mobile/`. Las capturas son generadas por Playwright, Flutter Web y el emulador Android desde ejecuciones reales. Antes de usar una imagen como evidencia, comprobar:

```bash
file evidencias/proyecto-aplicacion/web/*.png evidencias/proyecto-aplicacion/mobile/*.png
```

La evidencia textual de reinicio queda en `evidencias/proyecto-aplicacion/pruebas/persistencia-after-restart.json`; incluye producto, mensaje, historial Socket.IO y logs de los dos arranques.

La reproducibilidad sobre una BD temporal vacía queda registrada en `evidencias/proyecto-aplicacion/pruebas/clean-database-reproducibility.txt`; incluye init, migraciones, seed, `test:backend`, `test:products`, `test:last10` y la eliminación posterior de la BD aislada.

## Build APK

```bash
cd mobile-flutter
flutter build apk --release 2>&1 | tee ../evidencias/proyecto-aplicacion/mobile/flutter-build-apk-release-final.log
shasum -a 256 build/app/outputs/flutter-apk/app-release.apk | tee ../evidencias/proyecto-aplicacion/mobile/apk-sha256-final.txt
```

Si el entorno de signing no permite release, ejecutar `flutter build apk --debug`, guardar el log y reportar honestamente el tipo de APK. El APK pesado no se versiona por defecto.

La generación release validada produjo `mobile-flutter/build/app/outputs/flutter-apk/app-release.apk`, con SHA-256 `9a5ea18a3c9c67c8e5eb2dc50132e37986cbdfe6621768736511bf10bd354325`. La copia separada para la entrega académica es `~/Desktop/EcoHome_Proyecto_Aplicacion.apk`.

Las evidencias Android finales son:

- `evidencias/proyecto-aplicacion/mobile/android/01-login.png`
- `evidencias/proyecto-aplicacion/mobile/android/02-catalogo-creador.png`
- `evidencias/proyecto-aplicacion/mobile/android/03-contador-antes.png`
- `evidencias/proyecto-aplicacion/mobile/android/04-producto-creado-contador-despues.png`
- `evidencias/proyecto-aplicacion/mobile/android/05-chat-historial.png`
- `evidencias/proyecto-aplicacion/mobile/android/06-chat-envio.png`
- `evidencias/proyecto-aplicacion/mobile/android/07-chat-recepcion.png`
- `evidencias/proyecto-aplicacion/mobile/android/integration-test-android-final.log`
- `evidencias/proyecto-aplicacion/mobile/android/test-last10-android.log`

## Solución de problemas

- **PostgreSQL no responde:** iniciar Docker Desktop, ejecutar `npm run db:up` y comprobar `docker compose ps`; no usar `docker compose down -v` porque elimina el volumen.
- **Puerto ocupado:** ejecutar `lsof -nP -iTCP:3000 -sTCP:LISTEN` antes de detener cualquier proceso.
- **JWT_SECRET ausente:** copiar `.env.example` a `.env` y definir una clave local de al menos 32 caracteres.
- **CORS:** añadir el origen exacto, separado por comas, a `FRONTEND_ORIGIN`.
- **Android sin conexión:** usar `http://10.0.2.2:3000` dentro del emulador; un dispositivo físico necesita la IP LAN del equipo.
- **Flutter Web sin controles visibles:** activar la capa semántica del renderer haciendo foco/click en la página; el script final ya lo contempla.
- **Emulador ausente:** no fabricar capturas; iniciar `Medium_Phone_API_36.1` si está instalado o documentar la limitación.

## Reproducción del Proyecto de Aplicación

1. Crear `.env`, levantar PostgreSQL, aplicar `db:init` y `db:seed:demo`.
2. Iniciar backend y web; comprobar `/health`.
3. Iniciar sesión como `cliente` o registrarse; comprobar `NombreUsuario (N)`, productos y `creator_username`.
4. Crear, editar y eliminar un producto propio; probar el control administrativo con `admin`.
5. Abrir dos clientes y verificar `En línea`, historial de 10, envío y recepción `new-message`.
6. Ejecutar `test:backend` y `test:persistence`.
7. Ejecutar Playwright final, `npm run build`, `flutter analyze`, `flutter test`, `flutter build web`, el integration test Android en un device real y el build APK release.
8. Revisar `evidencias/proyecto-aplicacion/` y la matriz `ENTREGA_PROYECTO_APLICACION.md`.
