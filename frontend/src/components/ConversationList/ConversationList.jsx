import React from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import './ConversationList.css';

const ConversationList = ({ 
  conversations, 
  selectedConversation, 
  onSelectConversation,
  currentUserId 
}) => {
  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return format(date, 'HH:mm', { locale: ptBR });
  };

  const getConversationTitle = (conversation) => {
    const otherParticipants = conversation.participants.filter(
      p => p.id !== currentUserId
    );
    
    return otherParticipants.map(p => p.name).join(', ');
  };

  const getLastMessagePreview = (conversation) => {
    if (!conversation.last_message) return 'Nenhuma mensagem ainda';
    
    const isFromMe = conversation.last_message.sender_id === currentUserId;
    const prefix = isFromMe ? 'Você: ' : '';
    
    return prefix + conversation.last_message.content;
  };

  return (
    <div className="conversation-list">
      <h3 className="conversation-list-title">Conversas</h3>
      
      {conversations.length === 0 ? (
        <div className="empty-conversations">
          <p>Nenhuma conversa encontrada</p>
        </div>
      ) : (
        <div className="conversations">
          {conversations.map(conversation => (
            <div
              key={conversation.id}
              className={`conversation-item ${
                selectedConversation?.id === conversation.id ? 'active' : ''
              }`}
              onClick={() => onSelectConversation(conversation)}
            >
              <div className="conversation-avatar">
                {getConversationTitle(conversation).charAt(0)}
              </div>
              
              <div className="conversation-content">
                <div className="conversation-header">
                  <h4 className="conversation-title">
                    {getConversationTitle(conversation)}
                  </h4>
                  <span className="conversation-time">
                    {formatTime(conversation.updated_at)}
                  </span>
                </div>
                
                <p className="conversation-preview">
                  {getLastMessagePreview(conversation)}
                </p>
                
                {/* Contador de mensagens não lidas */}
                {conversation.unread_count > 0 && (
                  <span className="unread-badge">
                    {conversation.unread_count}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ConversationList;