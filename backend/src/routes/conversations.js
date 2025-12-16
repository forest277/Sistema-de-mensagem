const express = require('express');
const router = express.Router();

// Listar conversas do usuário
router.get('/', async (req, res) => {
  try {
    const result = await req.pool.query(`
      SELECT 
        c.id,
        c.created_at,
        c.updated_at,
        json_agg(json_build_object(
          'id', u.id,
          'name', u.name,
          'email', u.email
        )) as participants,
        (
          SELECT json_build_object(
            'id', m.id,
            'content', m.content,
            'created_at', m.created_at,
            'sender_id', m.sender_id
          )
          FROM messages m
          WHERE m.conversation_id = c.id
          ORDER BY m.created_at DESC
          LIMIT 1
        ) as last_message
      FROM conversations c
      JOIN conversation_participants cp ON c.id = cp.conversation_id
      JOIN users u ON cp.user_id = u.id
      WHERE c.id IN (
        SELECT conversation_id 
        FROM conversation_participants 
        WHERE user_id = $1
      )
      GROUP BY c.id
      ORDER BY c.updated_at DESC
    `, [req.userId]);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar conversas:', error);
    res.status(500).json({ error: 'Erro no servidor.' });
  }
});

// Criar nova conversa
router.post('/', async (req, res) => {
  const { participantIds } = req.body;
  
  if (!participantIds || !Array.isArray(participantIds)) {
    return res.status(400).json({ error: 'IDs dos participantes são obrigatórios.' });
  }
  
  // Adicionar o usuário atual aos participantes
  const allParticipantIds = [...new Set([req.userId, ...participantIds])];
  
  try {
    // Iniciar transação
    await req.pool.query('BEGIN');
    
    // Criar conversa
    const conversationResult = await req.pool.query(
      'INSERT INTO conversations DEFAULT VALUES RETURNING id',
      []
    );
    
    const conversationId = conversationResult.rows[0].id;
    
    // Adicionar participantes
    for (const participantId of allParticipantIds) {
      await req.pool.query(
        'INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2)',
        [conversationId, participantId]
      );
    }
    
    await req.pool.query('COMMIT');
    
    res.status(201).json({ 
      id: conversationId,
      message: 'Conversa criada com sucesso.'
    });
  } catch (error) {
    await req.pool.query('ROLLBACK');
    console.error('Erro ao criar conversa:', error);
    res.status(500).json({ error: 'Erro no servidor.' });
  }
});

// Buscar conversa por ID
router.get('/:id', async (req, res) => {
  try {
    const result = await req.pool.query(`
      SELECT 
        c.id,
        c.created_at,
        c.updated_at,
        json_agg(json_build_object(
          'id', u.id,
          'name', u.name,
          'email', u.email
        )) as participants
      FROM conversations c
      JOIN conversation_participants cp ON c.id = cp.conversation_id
      JOIN users u ON cp.user_id = u.id
      WHERE c.id = $1
      GROUP BY c.id
    `, [req.params.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Conversa não encontrada.' });
    }
    
    // Verificar se usuário é participante
    const isParticipant = await req.pool.query(
      'SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
      [req.params.id, req.userId]
    );
    
    if (isParticipant.rows.length === 0) {
      return res.status(403).json({ error: 'Acesso negado.' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao buscar conversa:', error);
    res.status(500).json({ error: 'Erro no servidor.' });
  }
});

module.exports = router;