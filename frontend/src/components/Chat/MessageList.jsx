import React, { useEffect, useRef } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import './MessageList.css';

const MessageList = ({ messages, currentUserId, onMessageRead }) => {
  const messagesEndRef = useRef(null);

  const formatMessageTime = (dateString) => {
    const date = new Date(dateString);
    return format(date, 'HH:mm', { locale: ptBR });
  };

  const isMyMessage = (message) => {
    return message.sender_id === currentUserId;
  };

  // Marcar mensagens como lidas quando visíveis
  useEffect(() => {
    const unreadMessages = messages.filter(
      msg => !msg.is_read && !isMyMessage(msg)
    );

    unreadMessages.forEach(msg => {
      onMessageRead(msg.id);
    });
  }, [messages, onMessageRead]);

  return (
    <div className="message-list">
      {messages.length === 0 ? (
        <div className="empty-messages">
          <p>Nenhuma mensagem ainda. Seja o primeiro a enviar!</p>
        </div>
      ) : (
        messages.map((message) => (
          <div
            key={message.id}
            className={`message-item ${isMyMessage(message) ? 'my-message' : 'other-message'}`}
          >
            <div className="message-content">
              <div className="message-text">{message.content}</div>
              <div className="message-footer">
                <span className="message-time">
                  {formatMessageTime(message.created_at)}
                </span>
                {isMyMessage(message) && (
                  <span className="message-status">
                    {message.is_read ? '✓✓' : '✓'}
                  </span>
                )}
              </div>
            </div>
            {!isMyMessage(message) && (
              <div className="message-sender">
                <span className="sender-name">{message.sender_name}</span>
              </div>
            )}
          </div>
        ))
      )}
      <div ref={messagesEndRef} />
    </div>
  );
};

export default MessageList;