import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { config } from './config.js';
import { getBearerToken, verifyToken } from './auth.js';
import {
  findUserById,
  getRecentMessages,
  initializeDatabase,
  insertMessage,
  pool,
} from './db.js';
import { authRouter } from './routes/auth.js';
import { messagesRouter } from './routes/messages.js';
import { productsRouter } from './routes/products.js';
import { usersRouter } from './routes/users.js';

const app = express();
const httpServer = http.createServer(app);

const corsOptions = {
  origin(origin, callback) {
    if (!origin || config.frontendOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`Origen no permitido: ${origin}`));
  },
};

app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: '16kb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ecohome-chat-api' });
});

app.use('/api/auth', authRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/products', productsRouter);
app.use('/api/users', usersRouter);

app.use((error, _req, res, _next) => {
  console.error('[http] Error no controlado:', error);
  res.status(500).json({ error: 'Error interno del servidor' });
});

const io = new Server(httpServer, {
  cors: corsOptions,
  transports: ['websocket', 'polling'],
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token
      || getBearerToken(socket.handshake.headers.authorization);
    const payload = verifyToken(token);
    const user = await findUserById(payload.sub);

    if (!user) return next(new Error('Usuario no encontrado'));

    socket.data.user = user;
    return next();
  } catch {
    return next(new Error('No autorizado: JWT invalido o ausente'));
  }
});

io.on('connection', async (socket) => {
  const user = socket.data.user;
  console.log(`[socket] usuario conectado: ${user.username} (socket ${socket.id})`);

  try {
    const recentMessages = await getRecentMessages(10);
    socket.emit('messages', recentMessages);
    console.log(`[socket] historial enviado a ${user.username}: ${recentMessages.length} mensaje(s)`);
  } catch (error) {
    console.error(`[socket] no se pudo cargar historial para ${user.username}:`, error);
    socket.emit('chat-error', { error: 'No se pudo cargar el historial' });
  }

  socket.on('new-message', async (payload, acknowledgement) => {
    const text = typeof payload?.text === 'string' ? payload.text.trim() : '';

    if (text.length < 1 || text.length > 1000) {
      socket.emit('chat-error', { error: 'El mensaje debe tener entre 1 y 1000 caracteres' });
      return acknowledgement?.({ ok: false, error: 'El mensaje debe tener entre 1 y 1000 caracteres' });
    }

    try {
      // La insercion termina antes de io.emit: el broadcast solo publica mensajes persistidos.
      const message = await insertMessage(user.id, text);
      io.emit('new-message', message);
      console.log(`[socket] new-message persistido y emitido: ${user.username} -> ${message.id}`);
      return acknowledgement?.({ ok: true, messageId: message.id });
    } catch (error) {
      console.error('[socket] no se pudo persistir el mensaje:', error);
      socket.emit('chat-error', { error: 'No se pudo guardar el mensaje' });
      return acknowledgement?.({ ok: false, error: 'No se pudo guardar el mensaje' });
    }
  });

  socket.on('disconnect', (reason) => {
    console.log(`[socket] usuario desconectado: ${user.username} (${reason})`);
  });
});

async function start() {
  await initializeDatabase({ seedDemo: false });
  httpServer.listen(config.port, () => {
    console.log(`[http] EcoHome API escuchando en http://localhost:${config.port}`);
    console.log(`[socket] Socket.IO integrado en http://localhost:${config.port}`);
  });
}

async function shutdown(signal) {
  console.log(`[server] ${signal}: cerrando servidor`);
  io.close();
  httpServer.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

start().catch(async (error) => {
  console.error('[server] no se pudo iniciar:', error);
  await pool.end();
  process.exit(1);
});
