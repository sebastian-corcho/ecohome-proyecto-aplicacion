# EcoHome Store · Caso práctico Unidad 2

Implementación funcional del chat interno corporativo solicitado en el enunciado académico. El proyecto usa Express.js, React, PostgreSQL, JWT y Socket.IO.

## Puesta en marcha

Requisitos: Node.js 20+, npm y Docker Desktop.

```bash
npm run install:all
npm run db:up
npm run db:init
```

En dos terminales:

```bash
npm run dev:backend
npm run dev:frontend
```

Abrir `http://localhost:5173`.

Usuarios demo sembrados automáticamente:

| Usuario | Contraseña | Área |
| --- | --- | --- |
| `ventas` | `ventas123` | Ventas |
| `logistica` | `logistica123` | Logística |
| `soporte` | `soporte123` | Soporte |

## Validación funcional real

Con el backend y PostgreSQL ejecutándose:

```bash
npm run test:e2e
```

La prueba inicia dos clientes Socket.IO autenticados en paralelo (`ventas` y `logistica`), envía 12 mensajes, comprueba el broadcast en ambos clientes, desconecta y reconecta uno para verificar los últimos 10, consulta el endpoint protegido contra PostgreSQL y confirma que un JWT inválido es rechazado. El resultado principal queda en `evidencias/e2e-results.json`; la carpeta histórica `evidence/` se conserva sin eliminar información útil.

## Contratos principales

- `POST /api/auth/login`: obtiene el JWT.
- `GET /api/auth/me`: valida el JWT por REST.
- `GET /api/messages?limit=10`: devuelve los mensajes persistidos más recientes.
- Socket.IO `auth.token`: JWT validado durante el handshake.
- Socket.IO `messages`: historial inicial de 10 mensajes.
- Socket.IO `new-message`: cada mensaje se inserta en `messages` antes de `io.emit('new-message', message)`.

La tabla `messages` contiene `id`, `user_id` como FK a `users`, `text` y `created_at`, además de un índice para ordenar eficientemente el historial reciente.

## Evidencias académicas

Las evidencias se generaron contra la aplicación real en ejecución. Las capturas de las actividades de interfaz fueron tomadas con Playwright usando dos contextos de navegador independientes: `ventas` y `logistica`. Los archivos de texto contienen las salidas de las consultas y pruebas ejecutadas, no datos simulados.

Para reproducir la validación completa, con PostgreSQL, backend y frontend activos:

```bash
npm run test:e2e
npm run test:last10
npm run test:playwright
npm run verify:restart
npm run test:restart-screenshot
npm run build
docker exec -i ecohome-postgres psql -U ecohome -d ecohome -c \
  'SELECT m.id, u.username, m.text, m.created_at FROM messages m JOIN users u ON u.id = m.user_id ORDER BY m.created_at DESC LIMIT 20;'
git diff --check
```

| Número | Evidencia | Requisito demostrado |
| --- | --- | --- |
| 01 | `evidencias/01-login-ventas.png` | Actividad 3: autenticación JWT y acceso de Ventas mediante React. |
| 02 | `evidencias/02-login-logistica.png` | Actividad 3: segundo usuario autenticado de forma independiente. |
| 03 | `evidencias/03-chat-ventas-mensaje-enviado.png` | Actividades 1 y 3: Ventas envía un mensaje desde el chat real. |
| 04 | `evidencias/04-chat-logistica-mensaje-recibido.png` | Actividades 1 y 3: Logística recibe el mensaje por Socket.IO sin recargar. |
| 05 | `evidencias/05-respuesta-logistica-recibida-ventas.png` | Actividades 1 y 3: respuesta de Logística recibida en Ventas en tiempo real. |
| 06 | `evidencias/06-historial-ultimos-10.png` | Actividad 3: React renderiza el historial inicial de los últimos 10 mensajes. |
| 07 | `evidencias/07-persistencia-postgresql.txt` | Actividad 2: consulta real de `id`, usuario, texto y `created_at` en PostgreSQL. |
| 08 | `evidencias/08-persistencia-despues-reinicio.txt` | Actividad 2: los mensajes sobreviven al reinicio exclusivo de Node/Express. |
| 09 | `evidencias/09-historial-despues-reinicio.png` | Actividades 2 y 3: historial cargado desde PostgreSQL después del reinicio. |
| 10 | `evidencias/10-validacion-ultimos-10.txt` | Actividad 3: con 12 mensajes, se entregan exactamente los 10 más recientes en orden cronológico. |
| 11 | `evidencias/11-pruebas-automatizadas.txt` | Actividades 1, 2 y 3: resumen reproducible de backend, Socket.IO, Playwright, build, PostgreSQL y formato. |
| 12 | `evidencias/12-logs-conexion-desconexion.txt` | Actividad 1: logs reales de conexión, desconexión, historial y emisión de mensajes Socket.IO. |
| 13 | `evidencias/e2e-results.json` | Actividades 1 y 2: dos clientes en paralelo, broadcast, reconexión, persistencia y rechazo de JWT inválido. |
| 14 | `evidencias/playwright-results.json` | Actividades 1 y 3: resultado de las seis capturas y aserciones visuales automatizadas. |

El detalle técnico y la relación literal con las Actividades 1, 2 y 3 también se encuentra en [INFORME_TECNICO.md](INFORME_TECNICO.md).
