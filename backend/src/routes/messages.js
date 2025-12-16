const express = require('express');
const router = express.Router();

// Obter mensagens de uma conversa
router.get('/conversation/:conversationId', async (req, res) => {
  try {
    // Verificar se usuário é participante
    const isParticipant = await req.pool.query(
      'SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
      [req.params.conversationId, req.userId]
    );
    
    if (isParticipant.rows.length === 0) {
      return res.status(403).json({ error: 'Acesso negado.' });
    }
    
    const result = await req.pool.query(`
      SELECT 
        m.id,
        m.content,
        m.is_read,
        m.created_at,
        m.read_at,
        m.sender_id,
        u.name as sender_name
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      WHERE m.conversation_id = $1
      ORDER BY m.created_at ASC
    `, [req.params.conversationId]);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar mensagens:', error);
    res.status(500).json({ error: 'Erro no servidor.' });
  }
});

// Enviar mensagem
router.post('/conversation/:conversationId', async (req, res) => {
  const { content } = req.body;
  
  if (!content || content.trim() === '') {
    return res.status(400).json({ error: 'Conteúdo da mensagem é obrigatório.' });
  }
  
  try {
    // Verificar se usuário é participante
    const isParticipant = await req.pool.query(
      'SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
      [req.params.conversationId, req.userId]
    );
    
    if (isParticipant.rows.length === 0) {
      return res.status(403).json({ error: 'Acesso negado.' });
    }
    
    const result = await req.pool.query(
      `INSERT INTO messages (conversation_id, sender_id, content) 
       VALUES ($1, $2, $3) 
       RETURNING id, content, is_read, created_at, sender_id`,
      [req.params.conversationId, req.userId, content]
    );
    
    // Atualizar timestamp da conversa
    await req.pool.query(
      'UPDATE conversations SET updated_at = NOW() WHERE id = $1',
      [req.params.conversationId]
    );
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao enviar mensagem:', error);
    res.status(500).json({ error: 'Erro no servidor.' });
  }
});

// Marcar mensagem como lida
router.put('/:id/read', async (req, res) => {
  try {
    const result = await req.pool.query(
      `UPDATE messages 
       SET is_read = true, read_at = NOW() 
       WHERE id = $1 
       RETURNING id, conversation_id`,
      [req.params.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Mensagem não encontrada.' });
    }
    
    res.json({ 
      messageId: result.rows[0].id,
      conversationId: result.rows[0].conversation_id
    });
  } catch (error) {
    console.error('Erro ao marcar como lida:', error);
    res.status(500).json({ error: 'Erro no servidor.' });
  }
});

module.exports = router;