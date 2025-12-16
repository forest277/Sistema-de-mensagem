import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import './NewConversation.css';

const NewConversation = ({ onConversationCreated }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        // Usando endpoint de busca ou fallback
        let response;
        try {
          response = await api.get('/users');
        } catch (error) {
          // Se o endpoint /users não existir, use usuários de exemplo
          console.log('Endpoint /users não disponível, usando usuários de exemplo');
          response = { data: [
            { id: 2, name: 'Maria Santos', email: 'usuario2@exemplo.com' },
            { id: 3, name: 'Pedro Oliveira', email: 'usuario3@exemplo.com' }
          ]};
        }
        
        setUsers(response.data);
        setFilteredUsers(response.data);
      } catch (error) {
        console.error('Erro ao buscar usuários:', error);
        // Usuários de fallback
        setUsers([
          { id: 2, name: 'Maria Santos', email: 'usuario2@exemplo.com' },
          { id: 3, name: 'Pedro Oliveira', email: 'usuario3@exemplo.com' }
        ]);
        setFilteredUsers([
          { id: 2, name: 'Maria Santos', email: 'usuario2@exemplo.com' },
          { id: 3, name: 'Pedro Oliveira', email: 'usuario3@exemplo.com' }
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, []);

  useEffect(() => {
    if (searchTerm.trim() === '') {
      setFilteredUsers(users);
    } else {
      const filtered = users.filter(user =>
        user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredUsers(filtered);
    }
  }, [searchTerm, users]);

  const handleSelectUser = (user) => {
    setSelectedUser(user);
  };

  const handleCreateConversation = async () => {
    if (!selectedUser) return;

    try {
      const response = await api.post('/conversations', {
        participantIds: [selectedUser.id]
      });

      if (onConversationCreated) {
        onConversationCreated(response.data.id);
      }
    } catch (error) {
      console.error('Erro ao criar conversa:', error);
      alert('Erro ao criar conversa. Tente novamente.');
    }
  };

  return (
    <div className="new-conversation-modal">
      <h3>Nova Conversa</h3>
      
      <div className="search-box">
        <input
          type="text"
          placeholder="Buscar por nome ou email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
      </div>

      {loading ? (
        <div className="loading-users">
          <div className="spinner"></div>
          <p>Carregando usuários...</p>
        </div>
      ) : (
        <>
          <div className="users-list">
            {filteredUsers.length === 0 ? (
              <div className="no-users">
                <p>Nenhum usuário encontrado</p>
                {users.length === 0 && (
                  <p className="hint">
                    Use os botões abaixo para conversar com usuários de exemplo
                  </p>
                )}
              </div>
            ) : (
              filteredUsers.map(user => (
                <div
                  key={user.id}
                  className={`user-item ${selectedUser?.id === user.id ? 'selected' : ''}`}
                  onClick={() => handleSelectUser(user)}
                >
                  <div className="user-avatar">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="user-info">
                    <h4>{user.name}</h4>
                    <p>{user.email}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {selectedUser && (
            <div className="selected-user">
              <p>Conversar com: <strong>{selectedUser.name}</strong></p>
              <button
                onClick={handleCreateConversation}
                className="create-conversation-btn"
              >
                Iniciar Conversa
              </button>
            </div>
          )}

          {!selectedUser && filteredUsers.length === 0 && (
            <div className="quick-suggestions">
              <p className="suggestion-title">Ou selecione rapidamente:</p>
              <div className="suggestion-buttons">
                {users.slice(0, 3).map(user => (
                  <button
                    key={user.id}
                    onClick={() => handleSelectUser(user)}
                    className="suggestion-btn"
                  >
                    {user.name.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default NewConversation;