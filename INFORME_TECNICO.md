# Informe técnico · Evidencias Caso Práctico Unidad 2

## Alcance

Se verificó la implementación solicitada en el enunciado de `referencias/CUA-E-ODA_u2.pdf` para las Actividades 1, 2 y 3. La validación utiliza Express.js, React, PostgreSQL, JWT y Socket.IO funcionando localmente.

La carpeta `referencias/` se mantuvo en solo lectura. La carpeta principal de resultados es `evidencias/`; la carpeta anterior `evidence/` se conserva porque contenía resultados útiles.

## Relación con el enunciado

| Número | Evidencia | Requisito demostrado |
| --- | --- | --- |
| 01 | `evidencias/01-login-ventas.png` | Actividad 3: pantalla React y autenticación del usuario Ventas. |
| 02 | `evidencias/02-login-logistica.png` | Actividad 3: pantalla React y autenticación independiente del usuario Logística. |
| 03 | `evidencias/03-chat-ventas-mensaje-enviado.png` | Actividades 1 y 3: emisión de un mensaje desde Ventas. |
| 04 | `evidencias/04-chat-logistica-mensaje-recibido.png` | Actividades 1 y 3: recepción de Ventas en Logística sin recarga mediante Socket.IO. |
| 05 | `evidencias/05-respuesta-logistica-recibida-ventas.png` | Actividades 1 y 3: respuesta de Logística recibida en Ventas sin recarga. |
| 06 | `evidencias/06-historial-ultimos-10.png` | Actividad 3: recepción y renderizado del historial inicial de 10 mensajes. |
| 07 | `evidencias/07-persistencia-postgresql.txt` | Actividad 2: persistencia real y consulta SQL de `id`, usuario, texto y `created_at`. |
| 08 | `evidencias/08-persistencia-despues-reinicio.txt` | Actividad 2: persistencia confirmada después de detener y volver a iniciar Node/Express sin tocar el volumen PostgreSQL. |
| 09 | `evidencias/09-historial-despues-reinicio.png` | Actividades 2 y 3: usuario autenticado nuevamente e historial recuperado desde la base de datos. |
| 10 | `evidencias/10-validacion-ultimos-10.txt` | Actividad 3: prueba controlada con 12 mensajes; entrega exacta de los mensajes 03–12, exclusión de 01–02 y orden cronológico. |
| 11 | `evidencias/11-pruebas-automatizadas.txt` | Actividades 1, 2 y 3: consolidado de pruebas de backend, Socket.IO, React/Playwright, PostgreSQL, build y `git diff --check`. |
| 12 | `evidencias/12-logs-conexion-desconexion.txt` | Actividad 1: trazas reales de conexión, desconexión, envío de historial y emisión persistida. |
| 13 | `evidencias/e2e-results.json` | Actividades 1 y 2: dos clientes Socket.IO autenticados en paralelo, 12 mensajes difundidos, reconexión, consulta persistida y JWT inválido rechazado. |
| 14 | `evidencias/playwright-results.json` | Actividades 1 y 3: aserciones de autenticación, comunicación bidireccional y validación visual del historial. |

## Verificaciones ejecutadas

La corrida final reporta 10 suites de verificación, 30 comprobaciones atómicas, 10 suites aprobadas y 0 fallidas:

1. Sintaxis de `server.js` y scripts de prueba: aprobada.
2. `npm run test:e2e`: aprobada; dos clientes paralelos, 12 mensajes recibidos por ambos, reconexión con últimos 10 y rechazo de JWT inválido.
3. `npm run test:last10`: aprobada; 12 mensajes controlados, exactamente 10 iniciales y exclusión de los 2 más antiguos.
4. `npm run verify:restart`: aprobada; login, mensajes persistidos e historial disponibles después del reinicio del backend.
5. `npm run test:playwright`: aprobada; seis capturas reales y comunicación Ventas → Logística → Ventas.
6. `npm run test:restart-screenshot`: aprobada; captura del historial después del reinicio.
7. `npm run build`: aprobada; Vite transformó 60 módulos y generó el bundle de producción.
8. Consulta de conteo y consulta detallada PostgreSQL: aprobada; 83 mensajes almacenados al cierre.
9. `GET /health`: aprobada con HTTP 200 y `{"status":"ok","service":"ecohome-chat-api"}`.
10. `git diff --check`: aprobada, sin errores de espacios o formato.

## Reproducción

```bash
npm run db:up
npm run db:init
npm run dev:backend
npm run dev:frontend
npm run test:e2e
npm run test:last10
npm run test:playwright
npm run verify:restart
npm run test:restart-screenshot
npm run build
git diff --check
```

La consulta de persistencia utilizada fue:

```sql
SELECT
  m.id,
  u.username,
  m.text,
  m.created_at
FROM messages AS m
JOIN users AS u ON u.id = m.user_id
ORDER BY m.created_at DESC, m.id DESC
LIMIT 20;
```

La salida completa de esa consulta está en `evidencias/07-persistencia-postgresql.txt`. El procedimiento de reinicio, incluyendo la confirmación de que el volumen `ecohome_postgres_data` no fue reiniciado ni eliminado, está en `evidencias/08-persistencia-despues-reinicio.txt`.
