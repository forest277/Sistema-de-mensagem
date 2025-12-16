import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../../context/AuthContext';
import ConversationList from '../../components/ConversationList/ConversationList';
import MessageList from '../../components/Chat/MessageList';
import MessageInput from '../../components/Chat/MessageInput';
import NewConversation from '../../components/NewConversation/NewConversation';
import api from '../../services/api';
import './Chat.css';

const Chat = () => {
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [socket, setSocket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showNewConversation, setShowNewConversation] = useState(false);
  const { user, logout } = useAuth();
  const messagesEndRef = useRef(null);

  // Função para carregar conversas
  const loadConversations = async () => {
    try {
      const response = await api.get('/conversations');
      setConversations(response.data);
      
      // Selecionar primeira conversa se houver
      if (response.data.length > 0 && !selectedConversation) {
        setSelectedConversation(response.data[0]);
      }
    } catch (error) {
      console.error('Erro ao carregar conversas:', error);
    } finally {
      setLoading(false);
    }
  };

  // Carregar conversas iniciais
  useEffect(() => {
    loadConversations();
  }, []);

  // Conectar WebSocket
  useEffect(() => {
    const token = localStorage.getItem('token');
    const newSocket = io('http://localhost:5000', {
      auth: { token }
    });
    
    setSocket(newSocket);
    
    newSocket.on('connect', () => {
      console.log('Conectado ao WebSocket');
      newSocket.emit('authenticate', user.id);
    });
    
    newSocket.on('new-message', (message) => {
      if (selectedConversation && message.conversation_id === selectedConversation.id) {
        setMessages(prev => [...prev, message]);
        
        // Atualizar última mensagem na lista de conversas
        setConversations(prev => 
          prev.map(conv => 
            conv.id === message.conversation_id 
              ? { ...conv, last_message: message }
              : conv
          )
        );
      }
    });
    
    newSocket.on('message-read', (data) => {
      setMessages(prev => 
        prev.map(msg => 
          msg.id === data.messageId 
            ? { ...msg, is_read: true, read_at: data.readAt }
            : msg
        )
      );
    });
    
    return () => {
      newSocket.disconnect();
    };
  }, [user]);

  // Carregar mensagens quando selecionar conversa
  useEffect(() => {
    if (selectedConversation && socket) {
      // Entrar na sala da conversa
      socket.emit('join-conversation', selectedConversation.id);
      
      const loadMessages = async () => {
        try {
          const response = await api.get(`/messages/conversation/${selectedConversation.id}`);
          setMessages(response.data);
        } catch (error) {
          console.error('Erro ao carregar mensagens:', error);
        }
      };
      
      loadMessages();
    }
  }, [selectedConversation, socket]);

  // Rolar para baixo quando novas mensagens chegarem
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Função para enviar mensagem
  const handleSendMessage = async (content) => {
    if (!content.trim() || !selectedConversation) return;
    
    try {
      const response = await api.post(`/messages/conversation/${selectedConversation.id}`, {
        content
      });
      
      // Enviar via WebSocket
      socket.emit('send-message', {
        conversationId: selectedConversation.id,
        senderId: user.id,
        content
      });
      
      setMessages(prev => [...prev, response.data]);
    } catch (error) {
      console.error('Erro ao enviar mensagem:', error);
    }
  };

  // Função para marcar mensagem como lida
  const handleMarkAsRead = (messageId) => {
    if (!socket || !selectedConversation) return;
    
    socket.emit('mark-as-read', {
      messageId,
      conversationId: selectedConversation.id
    });
    
    api.put(`/messages/${messageId}/read`);
  };

  // Função para criar nova conversa
  const handleCreateNewConversation = () => {
    setShowNewConversation(true);
  };

  // Função quando uma nova conversa é criada
  const handleConversationCreated = async (conversationId) => {
    setShowNewConversation(false);
    
    try {
      await loadConversations();
      
      // Buscar detalhes da nova conversa
      const convResponse = await api.get(`/conversations/${conversationId}`);
      setSelectedConversation(convResponse.data);
    } catch (error) {
      console.error('Erro ao buscar nova conversa:', error);
    }
  };

  // Função rápida para conversar com usuários pré-definidos
  const handleQuickStart = async (userId) => {
    try {
      const response = await api.post('/conversations', {
        participantIds: [userId]
      });
      
      await loadConversations();
      
      // Buscar detalhes da nova conversa
      const convResponse = await api.get(`/conversations/${response.data.id}`);
      setSelectedConversation(convResponse.data);
    } catch (error) {
      console.error('Erro ao criar conversa:', error);
      alert('Erro ao criar conversa. Tente novamente.');
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Carregando conversas...</p>
      </div>
    );
  }

  return (
    <div className="chat-container">
      {/* Sidebar */}
      <div className="sidebar">
        <div className="sidebar-header">
          <div className="user-info">
            <div className="avatar">{user.name.charAt(0)}</div>
            <div>
              <h3>{user.name}</h3>
              <p className="user-email">{user.email}</p>
            </div>
          </div>
          <button onClick={logout} className="logout-button">
            Sair
          </button>
        </div>

        {/* Botão Nova Conversa */}
        <div className="new-conversation-button-container">
          <button 
            onClick={handleCreateNewConversation}
            className="new-conversation-button"
          >
            + Nova Conversa
          </button>
        </div>
        
        <ConversationList
          conversations={conversations}
          selectedConversation={selectedConversation}
          onSelectConversation={setSelectedConversation}
          currentUserId={user.id}
        />
      </div>
      
      {/* Área principal do chat */}
      <div className="chat-main">
        {selectedConversation ? (
          <>
            <div className="chat-header">
              <div className="conversation-info">
                <h3>
                  {selectedConversation.participants
                    .filter(p => p.id !== user.id)
                    .map(p => p.name)
                    .join(', ')}
                </h3>
                <p className="participants-count">
                  {selectedConversation.participants.length} participante(s)
                </p>
              </div>
            </div>
            
            <div className="messages-container">
              <MessageList
                messages={messages}
                currentUserId={user.id}
                onMessageRead={handleMarkAsRead}
              />
              <div ref={messagesEndRef} />
            </div>
            
            <MessageInput onSendMessage={handleSendMessage} />
          </>
        ) : (
          <div className="empty-chat">
            <div className="empty-chat-content">
              <h2>Bem-vindo ao Messenger Chat</h2>
              <p>Selecione uma conversa para começar a enviar mensagens</p>
              
              {conversations.length === 0 && (
                <>
                  <p className="empty-conversations">
                    Você ainda não tem conversas. Que tal iniciar uma nova?
                  </p>
                  <div className="quick-start-buttons">
                    <button 
                      onClick={() => handleQuickStart(2)} // Maria
                      className="quick-button"
                    >
                      Conversar com Maria
                    </button>
                    <button 
                      onClick={() => handleQuickStart(3)} // Pedro
                      className="quick-button"
                    >
                      Conversar com Pedro
                    </button>
                    <button 
                      onClick={handleCreateNewConversation}
                      className="quick-button primary"
                    >
                      Escolher Outro Usuário
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal de Nova Conversa */}
      {showNewConversation && (
        <div className="modal-overlay">
          <div className="modal-content">
            <NewConversation 
              onConversationCreated={handleConversationCreated}
            />
            <button 
              onClick={() => setShowNewConversation(false)}
              className="close-modal-btn"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Chat;