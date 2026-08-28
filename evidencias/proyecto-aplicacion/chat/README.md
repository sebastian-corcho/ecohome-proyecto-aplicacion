# Evidencias de chat

La comprobación automatizada del chat queda centralizada en:

- `../backend/final-api-results.json`: handshake JWT, exactamente 10 mensajes, persistencia y broadcast.
- `../pruebas/persistencia-after-restart.json`: reconexión e historial tras reiniciar el backend.
- `../web/07-chat-historial.png` a `10-chat-historial-reconexion.png`: flujo real en React.
- `../mobile/04-flutter-web-chat.png`: flujo real en Flutter Web.
- `../mobile/android/05-chat-historial.png`: historial real recibido al conectar en Android.
- `../mobile/android/06-chat-envio.png`: envío real desde Android.
- `../mobile/android/07-chat-recepcion.png`: recepción real por broadcast en Android.
- `../mobile/android/integration-test-android-final.log`: integración Android final PASS.
- `../mobile/android/test-last10-android.log`: últimos 10 mensajes, con marcadores 03..12 en orden cronológico.
