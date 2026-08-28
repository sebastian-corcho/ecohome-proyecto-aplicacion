# Evidencias · Proyecto de Aplicación

Esta carpeta se genera exclusivamente para la entrega final. No contiene copias de `evidencias/unidad3/` ni imágenes simuladas.

- `backend/`: resultado de API, autenticación, CRUD, autorización, stats y trazabilidad.
- `web/`: capturas Playwright reales de signup/login, catálogo, contador, CRUD y chat.
- `mobile/`: resultados y capturas Flutter Web, el APK release validado y sus hashes.
- `mobile/android/`: capturas reales del AVD `Medium_Phone_API_36.1`, log del integration test y validación de los últimos 10 mensajes.
- `chat/`: índice de las evidencias reales de historial, broadcast, recepción y reconexión.
- `pruebas/`: persistencia real después de detener/reiniciar backend y reproducibilidad sobre BD limpia.

Las evidencias de pruebas son `pruebas/persistencia-after-restart.json` y `pruebas/clean-database-reproducibility.txt`. Los artefactos APK vigentes son únicamente `mobile/flutter-build-apk-release-final.log` y `mobile/apk-sha256-final.txt`.

Los JSON incluyen timestamp, URL local, assertions y estado. Las capturas deben validarse con `file` y nunca editarse para aparentar PASS.
