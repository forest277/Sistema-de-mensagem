const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const { Pool } = require('pg');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const conversationRoutes = require('./routes/conversations');
const messageRoutes = require('./routes/messages');
const { authenticate } = require('./middleware/auth');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true
  }
});

// Configuração do banco de dados
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Testar conexão com o banco
pool.connect()
  .then(() => console.log('✅ Conectado ao PostgreSQL'))
  .catch(err => console.error('❌ Erro ao conectar ao PostgreSQL:', err));

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true
}));
app.use(express.json());

// Adicionar pool às requisições
app.use((req, res, next) => {
  req.pool = pool;
  next();
});

// Rotas
app.use('/api/auth', authRoutes);
app.use('/api/conversations', authenticate, conversationRoutes);
app.use('/api/messages', authenticate, messageRoutes);

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Servidor rodando' });
});

// WebSocket
const onlineUsers = new Map();

const userRoutes = require('./routes/users');

app.use('/api/users', authenticate, userRoutes);

io.on('connection', (socket) => {
  console.log('Novo cliente conectado:', socket.id);
  
  socket.on('authenticate', (userId) => {
    onlineUsers.set(userId, socket.id);
    console.log(`Usuário ${userId} conectado`);
  });
  
  socket.on('join-conversation', (conversationId) => {
    socket.join(`conversation-${conversationId}`);
    console.log(`Usuário entrou na conversa: ${conversationId}`);
  });
  
  socket.on('send-message', async (data) => {
    try {
      const result = await pool.query(
        'INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING *',
        [data.conversationId, data.senderId, data.content]
      );
      
      const message = result.rows[0];
      
      // Notificar participantes
      const participants = await pool.query(
        'SELECT user_id FROM conversation_participants WHERE conversation_id = $1',
        [data.conversationId]
      );
      
      participants.rows.forEach(participant => {
        const userSocketId = onlineUsers.get(participant.user_id);
        if (userSocketId) {
          io.to(userSocketId).emit('new-message', message);
        }
      });
      
      io.to(`conversation-${data.conversationId}`).emit('new-message', message);
    } catch (error) {
      console.error('Erro ao enviar mensagem:', error);
    }
  });
  
  socket.on('mark-as-read', async (data) => {
    try {
      await pool.query(
        'UPDATE messages SET is_read = true, read_at = NOW() WHERE id = $1 AND conversation_id = $2',
        [data.messageId, data.conversationId]
      );
      
      io.to(`conversation-${data.conversationId}`).emit('message-read', {
        messageId: data.messageId,
        readAt: new Date()
      });
    } catch (error) {
      console.error('Erro ao marcar como lida:', error);
    }
  });
  
  socket.on('disconnect', () => {
    // Remover usuário dos online
    for (const [userId, socketId] of onlineUsers.entries()) {
      if (socketId === socket.id) {
        onlineUsers.delete(userId);
        console.log(`Usuário ${userId} desconectado`);
        break;
      }
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});