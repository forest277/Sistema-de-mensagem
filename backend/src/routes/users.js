const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');

// Listar todos os usuários (exceto o atual)
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await req.pool.query(
      `SELECT id, name, email, created_at 
       FROM users 
       WHERE id != $1 
       ORDER BY name ASC`,
      [req.userId]
    );
    
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar usuários:', error);
    res.status(500).json({ error: 'Erro no servidor.' });
  }
});

// Buscar usuários por nome ou email
router.get('/search', authenticate, async (req, res) => {
  const { query } = req.query;
  
  if (!query || query.trim() === '') {
    return res.json([]);
  }
  
  try {
    const searchTerm = `%${query}%`;
    const result = await req.pool.query(
      `SELECT id, name, email, created_at 
       FROM users 
       WHERE id != $1 
         AND (LOWER(name) LIKE LOWER($2) OR LOWER(email) LIKE LOWER($2))
       ORDER BY name ASC
       LIMIT 20`,
      [req.userId, searchTerm]
    );
    
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar usuários:', error);
    res.status(500).json({ error: 'Erro no servidor.' });
  }
});

module.exports = router;