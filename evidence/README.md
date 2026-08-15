# Evidencias de ejecución

`e2e-results.json` es generado por `npm run test:e2e` y contiene el resultado de la prueba real con dos clientes Socket.IO autenticados en paralelo, la comprobación del historial de 10 mensajes, la consulta REST contra PostgreSQL y el rechazo de un JWT inválido.

`backend-socket-run.log` conserva los logs de conexión, desconexión, persistencia y broadcast de la corrida final.
