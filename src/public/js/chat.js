let currentChatUserRole = null;
let currentUserRole = null;

function initializeChat() {
  const token = getCookie('auth_token');
  console.log('Initializing chat with token:', token ? 'Token found (length: ' + token.length + ')' : 'No token');
  
  if (!token) {
    console.error('No auth token found');
    updateConnectionStatus(false, 'No authentication token found. Please login again.');
    return;
  }

  console.log('Connecting to Socket.IO server...');
  socket = io('http://localhost:3000', {
    auth: {
      token: token
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000
  });

  socket.on('connect', () => {
    console.log('Connected to chat server', socket.id);
    updateConnectionStatus(true);
  });

  socket.on('receive_message', (message) => {
    console.log('Received message:', message);
    if (currentChatUserId && 
        (message.sender._id === currentChatUserId || message.receiver._id === currentChatUserId)) {
      displayMessage(message);
    } else {
      const isTask = message.isTask;
      showToastNotification(
        isTask ? 'New Task Assigned' : 'New Message',
        `${message.sender.name}: ${isTask ? 'assigned you a task' : message.message.substring(0, 50) + '...'}`
      );
      loadContacts();
      if (document.body.dataset.userRole === 'user') {
        loadSubscriptions();
      }
      console.log('Message not for current chat:', { currentChatUserId, senderId: message.sender._id, receiverId: message.receiver._id });
    }
  });

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error.message);
    updateConnectionStatus(false, 'Connection error: ' + error.message);
  });

  socket.on('disconnect', (reason) => {
    console.log('Socket disconnected:', reason);
    updateConnectionStatus(false, 'Disconnected: ' + reason);
  });

  socket.on('message_error', (data) => {
    console.error('Message error:', data);
    alert(data.error);
  });

  socket.on('newSubscription', (data) => {
    console.log('New subscription notification:', data);
    showToastNotification('New trainee Subscribed!', data.message);
    loadContacts();
  });

  socket.on('task_update', (data) => {
    console.log('Task update notification:', data);
    if (data.action === 'completed') {
      showToastNotification('Task Completed', `${data.traineeName || 'A trainee'} completed a task`);
    } else if (data.action === 'assigned') {
      showToastNotification('New Task', `${data.trainerName || 'Your trainer'} assigned you a new task`);
    }
    loadContacts();
    if (document.body.dataset.userRole === 'user') {
      loadSubscriptions();
    }
  });

  socket.on('messages_read_by', (data) => {
    console.log('Messages read by:', data);
    loadContacts();
    if (document.body.dataset.userRole === 'user') {
      loadSubscriptions();
    }
  });
}

function showToastNotification(title, message) {
  const toastId = 'toast-' + Date.now();
  const toastHTML = `
    <div id="${toastId}" class="toast-notification" onclick="this.remove()">
      <div style="display: flex; align-items: start; gap: 12px;">
        <i class="fas fa-bell" style="font-size: 20px;"></i>
        <div style="flex: 1;">
          <div style="font-weight: 700; font-size: 1rem; margin-bottom: 4px;">${escapeHtml(title)}</div>
          <div style="font-size: 0.875rem; opacity: 0.95;">${escapeHtml(message)}</div>
        </div>
        <i class="fas fa-times" style="opacity: 0.7; cursor: pointer;"></i>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', toastHTML);
  
  setTimeout(() => {
    const toast = document.getElementById(toastId);
    if (toast) toast.remove();
  }, 5000);
}

function updateConnectionStatus(isConnected, errorMsg = '') {
  let statusDiv = document.getElementById('connection-status');
  if (!statusDiv) {
    statusDiv = document.createElement('div');
    statusDiv.id = 'connection-status';
    statusDiv.style.cssText = 'position: fixed; top: 70px; right: 20px; padding: 12px 20px; border-radius: 8px; font-size: 14px; z-index: 1000; transition: all 0.3s ease;';
    document.body.appendChild(statusDiv);
  }

  if (isConnected) {
    statusDiv.style.background = 'linear-gradient(135deg, #10b981, #06b6d4)';
    statusDiv.style.color = 'white';
    statusDiv.innerHTML = '<i class="fas fa-check-circle"></i> Connected';
    setTimeout(() => {
      statusDiv.style.opacity = '0';
      setTimeout(() => statusDiv.style.display = 'none', 300);
    }, 2000);
  } else {
    statusDiv.style.display = 'block';
    statusDiv.style.opacity = '1';
    statusDiv.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
    statusDiv.style.color = 'white';
    statusDiv.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${errorMsg || 'Disconnected'}`;
  }
}

function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
  return null;
}

async function loadSubscriptions() {
  const subscriptionsDiv = document.getElementById('my-subscriptions');
  if (!subscriptionsDiv) return;
  
  try {
    const response = await fetch('/subscriptions/my-subscriptions', {
      credentials: 'include'
    });
    
    if (response.ok) {
      const data = await response.json();
      const subscriptions = data.subscriptions || [];
      
      if (subscriptions.length === 0) {
        subscriptionsDiv.innerHTML = `
          <div style="text-align: center; padding: 40px; color: #94a3b8; background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 16px;">
            <i class="fas fa-user-slash" style="font-size: 3rem; opacity: 0.3; margin-bottom: 16px;"></i>
            <h3 style="color: #e2e8f0; margin-bottom: 8px;">No Active Subscriptions</h3>
            <p>Subscribe to a trainer below to start consulting</p>
          </div>
        `;
      } else {
        subscriptionsDiv.innerHTML = `
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px;">
            ${subscriptions.map(sub => `
              <div class="${sub.unreadCount > 0 ? 'notification-highlight' : ''}" style="background: linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(6, 182, 212, 0.1)); border: 2px solid ${sub.unreadCount > 0 ? '#ef4444' : 'rgba(16, 185, 129, 0.3)'}; border-radius: 16px; padding: 20px; position: relative; overflow: hidden; transition: all 0.3s ease;">
                ${sub.unreadCount > 0 ? `<div class="notification-badge" style="position: absolute; top: 10px; right: 10px; background: #ef4444; color: white; padding: 4px 10px; border-radius: 50%; font-size: 0.85rem; font-weight: 700; min-width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(239, 68, 68, 0.6);">${sub.unreadCount}</div>` : `<div style="position: absolute; top: 10px; right: 10px; background: #10b981; color: white; padding: 4px 12px; border-radius: 20px; font-size: 0.75rem; font-weight: 700;">ACTIVE</div>`}
                <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 8px;">
                  <div style="width: 60px; height: 60px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 24px; position: relative;">
                    ${sub.trainer.name.charAt(0).toUpperCase()}
                    ${sub.unreadCount > 0 ? '<div style="position: absolute; top: -2px; right: -2px; width: 16px; height: 16px; background: #ef4444; border: 2px solid #1e1b4b; border-radius: 50%; animation: pulseGlow 2s ease-in-out infinite;"></div>' : ''}
                  </div>
                  <div style="flex: 1;">
                    <h3 style="margin: 0; color: #e2e8f0; font-size: 1.1rem;">${escapeHtml(sub.trainer.name)}</h3>
                    <p style="margin: 4px 0 0 0; color: #10b981; font-size: 0.875rem;"><i class="fas fa-stethoscope"></i> ${escapeHtml(sub.trainer.specialty || 'General Practice')}</p>
                    ${sub.unreadCount > 0 ? `<p style="margin: 4px 0 0 0; color: #ef4444; font-size: 0.75rem; font-weight: 600;">
                      <i class="fas fa-${sub.unreadTaskCount > 0 ? 'clipboard-list' : 'comment-dots'}"></i> 
                      ${sub.unreadTaskCount > 0 ? `${sub.unreadTaskCount} new task${sub.unreadTaskCount > 1 ? 's' : ''}` : `${sub.unreadCount} new message${sub.unreadCount > 1 ? 's' : ''}`}
                      ${sub.unreadTaskCount > 0 && sub.unreadCount > sub.unreadTaskCount ? ` & ${sub.unreadCount - sub.unreadTaskCount} message${(sub.unreadCount - sub.unreadTaskCount) > 1 ? 's' : ''}` : ''}
                    </p>` : ''}
                  </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
                  <div style="background: rgba(16, 185, 129, 0.2); padding: 10px; border-radius: 8px; text-align: center;">
                    <div style="color: #10b981; font-size: 0.75rem; margin-bottom: 4px;">Days Left</div>
                    <div style="color: #e2e8f0; font-size: 1.5rem; font-weight: 700;">${sub.daysRemaining}</div>
                  </div>
                  <div style="background: rgba(99, 102, 241, 0.2); padding: 10px; border-radius: 8px; text-align: center;">
                    <div style="color: #818cf8; font-size: 0.75rem; margin-bottom: 4px;">Plan</div>
                    <div style="color: #e2e8f0; font-size: 1rem; font-weight: 700;">${sub.plan}</div>
                  </div>
                </div>
                <a href="/chat/trainer/${sub.trainer._id}" style="width: 100%; padding: 12px; background: linear-gradient(135deg, #10b981, #06b6d4); color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; transition: all 0.3s ease; text-decoration: none; display: block; text-align: center;">
                  <i class="fas fa-comments"></i> Start Consultation
                </a>
              </div>
            `).join('')}
          </div>
        `;
      }
    }
  } catch (error) {
    console.error('Error loading subscriptions:', error);
  }
}

async function loadContacts() {
  const traineesGrid = document.getElementById('trainees-grid');
  const trainersGrid = document.getElementById('trainers-grid');
  
  const istrainer = document.body.dataset.userRole === 'trainer';
  const endpoint = istrainer ? '/chat/users' : '/chat/trainers';
  
  const targetGrid = istrainer ? traineesGrid : trainersGrid;
  if (!targetGrid) return;
  
  if (!istrainer) {
    loadSubscriptions();
  }
  
  try {
    const token = getCookie('auth_token');
    const headers = {};
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    const response = await fetch(endpoint, {
      headers: headers,
      credentials: 'include'
    });

    if (response.ok) {
      const data = await response.json();
      console.log('Contacts response:', data);
      const contacts = istrainer ? (data.users || []) : (data.trainers || []);
      const subscribedIds = data.subscribedtrainerIds || [];
      console.log('Loaded contacts:', contacts.length, 'contacts');

      if (contacts.length === 0) {
        targetGrid.innerHTML = `
          <div style="text-align: center; padding: 40px; color: #64748b; grid-column: 1 / -1;">
            <i class="fas fa-${istrainer ? 'users' : 'user-md'}" style="font-size: 3rem; margin-bottom: 12px; opacity: 0.3;"></i>
            <p>No ${istrainer ? 'trainees' : 'trainers'} available</p>
          </div>
        `;
      } else {
        if (istrainer) {
          targetGrid.innerHTML = contacts.map(contact => `
            <div class="trainer-card ${contact.unreadCount > 0 ? 'notification-highlight' : ''}" data-trainee-id="${contact._id}" style="background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 16px; padding: 24px; transition: all 0.3s ease; cursor: pointer; position: relative;" onmouseenter="this.style.borderColor='rgba(16, 185, 129, 0.5)'; this.style.transform='translateY(-4px)'" onmouseleave="this.style.borderColor='${contact.unreadCount > 0 ? '#ef4444' : 'rgba(255, 255, 255, 0.1)'}'; this.style.transform='translateY(0)'">
              ${contact.unreadCount > 0 ? `<div class="notification-badge" style="position: absolute; top: 12px; right: 12px; background: #ef4444; color: white; padding: 4px 10px; border-radius: 50%; font-size: 0.85rem; font-weight: 700; min-width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(239, 68, 68, 0.6);">${contact.unreadCount}</div>` : ''}
              <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 20px;">
                <div style="width: 64px; height: 64px; border-radius: 50%; background: linear-gradient(135deg, #10b981, #06b6d4); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 24px; flex-shrink: 0; position: relative;">
                  ${contact.name.charAt(0).toUpperCase()}
                  ${contact.unreadCount > 0 ? '<div style="position: absolute; top: -2px; right: -2px; width: 16px; height: 16px; background: #ef4444; border: 2px solid #1e1b4b; border-radius: 50%;"></div>' : ''}
                </div>
                <div style="flex: 1;">
                  <h3 style="margin: 0 0 4px 0; color: #e2e8f0; font-size: 1.25rem;">${escapeHtml(contact.name)}</h3>
                  <p style="margin: 0; color: #94a3b8; font-size: 0.875rem;"><i class="fas fa-envelope"></i> ${escapeHtml(contact.email)}</p>
                  ${contact.unreadCount > 0 ? `<p style="margin: 4px 0 0 0; color: #ef4444; font-size: 0.75rem; font-weight: 600;"><i class="fas fa-comment-dots"></i> ${contact.unreadCount} new message${contact.unreadCount > 1 ? 's' : ''}</p>` : ''}
                </div>
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px;">
                <div style="background: rgba(16, 185, 129, 0.1); padding: 12px; border-radius: 8px; border: 1px solid rgba(16, 185, 129, 0.2);">
                  <div style="color: #10b981; font-size: 0.75rem; margin-bottom: 4px;"><i class="fas fa-trophy"></i> XP</div>
                  <div style="color: #e2e8f0; font-size: 1.25rem; font-weight: 700;">${contact.xp || 0}</div>
                </div>
                <div style="background: rgba(249, 115, 22, 0.1); padding: 12px; border-radius: 8px; border: 1px solid rgba(249, 115, 22, 0.2);">
                  <div style="color: #f97316; font-size: 0.75rem; margin-bottom: 4px;"><i class="fas fa-fire"></i> Streak</div>
                  <div style="color: #e2e8f0; font-size: 1.25rem; font-weight: 700;">${contact.currentStreak || 0}</div>
                </div>
              </div>
              <a href="/chat/trainee/${contact._id}" style="width: 100%; padding: 12px; background: linear-gradient(135deg, #10b981, #06b6d4); color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; text-decoration: none; transition: all 0.3s ease;" onmouseenter="this.style.transform='scale(1.02)'" onmouseleave="this.style.transform='scale(1)'">
                <i class="fas fa-user-circle"></i> View Profile
              </a>
            </div>
          `).join('');
        } else {
          targetGrid.innerHTML = contacts.map(contact => {
            const isSubscribed = subscribedIds.includes(contact._id);
            return `
            <div class="trainer-card ${contact.unreadCount > 0 ? 'notification-highlight' : ''}" style="background: rgba(255, 255, 255, 0.02); border: 2px solid ${contact.unreadCount > 0 ? '#ef4444' : (isSubscribed ? 'rgba(16, 185, 129, 0.5)' : 'rgba(255, 255, 255, 0.1)')}; border-radius: 16px; padding: 24px; transition: all 0.3s ease; position: relative;" onmouseenter="this.style.borderColor='rgba(16, 185, 129, 0.5)'; this.style.transform='translateY(-4px)'" onmouseleave="this.style.borderColor='${contact.unreadCount > 0 ? '#ef4444' : (isSubscribed ? 'rgba(16, 185, 129, 0.5)' : 'rgba(255, 255, 255, 0.1)')}'; this.style.transform='translateY(0)'">
              ${contact.unreadCount > 0 ? `<div class="notification-badge">${contact.unreadCount}</div>` : (isSubscribed ? '<div style="position: absolute; top: 12px; right: 12px; background: #10b981; color: white; padding: 4px 10px; border-radius: 12px; font-size: 0.7rem; font-weight: 700;">SUBSCRIBED</div>' : '')}
              <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 16px;">
                <div style="width: 64px; height: 64px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 24px; flex-shrink: 0;">
                  ${contact.name.charAt(0).toUpperCase()}
                </div>
                <div style="flex: 1;">
                  <h3 style="margin: 0 0 4px 0; color: #e2e8f0; font-size: 1.25rem;">${escapeHtml(contact.name)}</h3>
                  <p style="margin: 0; color: #a78bfa; font-size: 0.875rem;"><i class="fas fa-stethoscope"></i> ${escapeHtml(contact.specialty || 'General Practice')}</p>
                  <p style="margin: 4px 0 0 0; color: #94a3b8; font-size: 0.75rem;"><i class="fas fa-briefcase-medical"></i> ${contact.experience || 0} years exp.</p>
                  ${contact.unreadCount > 0 ? `<p style="margin: 4px 0 0 0; color: #ef4444; font-size: 0.75rem; font-weight: 600;"><i class="fas fa-comment-dots"></i> ${contact.unreadCount} new message${contact.unreadCount > 1 ? 's' : ''}</p>` : ''}
                </div>
              </div>
              <a href="${isSubscribed ? `/chat/trainer/${contact._id}` : `javascript:showSubscriptionPlans('${contact._id}', '${escapeQuotes(contact.name)}', '${escapeQuotes(contact.specialty || 'General Practice')}', ${contact.consultationFees.sevenDay}, ${contact.consultationFees.oneMonth}, ${contact.consultationFees.threeMonth})`}" style="width: 100%; padding: 12px; background: ${isSubscribed ? 'linear-gradient(135deg, #10b981, #06b6d4)' : 'linear-gradient(135deg, #6366f1, #8b5cf6)'}; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; transition: all 0.3s ease; text-decoration: none; display: block; text-align: center;">
                <i class="fas fa-${isSubscribed ? 'comments' : 'crown'}"></i> ${isSubscribed ? 'View Profile & Chat' : 'View Plans'}
              </a>
            </div>
          `;
          }).join('');
        }
      }
    } else {
      targetGrid.innerHTML = `
        <div style="text-align: center; padding: 40px; color: #ef4444; grid-column: 1 / -1;">
          <i class="fas fa-exclamation-triangle"></i>
          <p>Error loading contacts</p>
        </div>
      `;
    }
  } catch (error) {
    console.error('Error loading contacts:', error);
    console.error('Error details:', error.message, error.stack);
    targetGrid.innerHTML = `
      <div style="text-align: center; padding: 40px; color: #ef4444; grid-column: 1 / -1;">
        <i class="fas fa-exclamation-triangle"></i>
        <p>Error loading contacts: ${error.message}</p>
      </div>
    `;
  }
}

function selectContact(userId, userName, info) {
  currentChatUserId = userId;
  currentChatUserName = userName;

  document.querySelectorAll('.contact-item').forEach(item => {
    item.classList.remove('active');
  });

  const selectedContact = document.querySelector(`[data-user-id="${userId}"]`);
  if (selectedContact) {
    selectedContact.classList.add('active');
  }

  document.getElementById('no-chat-selected').style.display = 'none';
  document.getElementById('chat-area').style.display = 'flex';

  document.getElementById('chat-user-name').textContent = userName;
  document.getElementById('chat-user-specialty').textContent = info;
  document.getElementById('chat-user-avatar').textContent = userName.charAt(0).toUpperCase();

  socket.emit('join_chat', userId);

  loadChatHistory(userId);
}
function escapeQuotes(text) {
  return text.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

async function loadChatHistory(userId) {
  const messagesContainer = document.getElementById('chat-messages');
  messagesContainer.innerHTML = `
    <div style="text-align: center; padding: 20px; color: #94a3b8;">
      <i class="fas fa-spinner fa-spin"></i> Loading messages...
    </div>
  `;

  try {
    const token = getCookie('auth_token');
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    const response = await fetch(`/chat/history/${userId}`, {
      headers: headers,
      credentials: 'include'
    });

    if (response.ok) {
      const data = await response.json();
      const messages = data.messages || [];

      messagesContainer.innerHTML = '';

      if (messages.length === 0) {
        messagesContainer.innerHTML = `
          <div style="text-align: center; padding: 40px; color: #64748b;">
            <i class="fas fa-comments" style="font-size: 2rem; margin-bottom: 12px; opacity: 0.3;"></i>
            <p>No messages yet. Start the conversation!</p>
          </div>
        `;
      } else {
        messages.forEach(message => {
          displayMessage(message, false);
        });
        scrollToBottom();
      }

      const readToken = getCookie('auth_token');
      const readHeaders = {};
      if (readToken) {
        readHeaders['Authorization'] = `Bearer ${readToken}`;
      }
      
      await fetch(`/chat/read/${userId}`, {
        method: 'PUT',
        headers: readHeaders,
        credentials: 'include'
      });
    }
  } catch (error) {
    console.error('Error loading chat history:', error);
    messagesContainer.innerHTML = `
      <div style="text-align: center; padding: 40px; color: #ef4444;">
        <i class="fas fa-exclamation-triangle"></i>
        <p>Error loading messages</p>
      </div>
    `;
  }
}

function displayMessage(message, animate = true) {
  if (message.isTask) return;
  
  const messagesContainer = document.getElementById('chat-messages');
  
  const placeholder = messagesContainer.querySelector('[style*="text-align: center"]');
  if (placeholder) {
    placeholder.remove();
  }

  const isSent = message.sender._id !== currentChatUserId;
  const messageDiv = document.createElement('div');
  messageDiv.className = `chat-message ${isSent ? 'sent' : 'received'}`;
  
  const time = new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  messageDiv.innerHTML = `
    <div class="message-avatar">${message.sender.name.charAt(0).toUpperCase()}</div>
    <div class="message-content">
      <div class="message-text">${escapeHtml(message.message)}</div>
      <div class="message-time">${time}</div>
    </div>
  `;

  messagesContainer.appendChild(messageDiv);
  scrollToBottom();
}

function sendMessage() {
  const input = document.getElementById('chat-message-input');
  const message = input.value.trim();

  if (!message || !currentChatUserId) {
    console.log('Cannot send message:', { message, currentChatUserId });
    return;
  }

  if (!socket || !socket.connected) {
    console.error('Socket not connected');
    alert('Connection error. Please refresh the page.');
    return;
  }

  socket.emit('send_message', {
    receiverId: currentChatUserId,
    message: message
  });

  input.value = '';
}



function scrollToBottom() {
  const messagesContainer = document.getElementById('chat-messages');
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

document.addEventListener('DOMContentLoaded', () => {
  const traineesGrid = document.getElementById('trainees-grid');
  const trainersGrid = document.getElementById('trainers-grid');
  
  if (!traineesGrid && !trainersGrid) return;

  if (traineesGrid) {
  }
  
  loadContacts();
});

async function markTaskComplete(messageId) {
  try {
    const token = getCookie('auth_token');
    const response = await fetch(`/chat/task/${messageId}/complete`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      credentials: 'include'
    });
    
    if (response.ok) {
      const data = await response.json();
      if (currentChatUserId) {
        loadChatHistory(currentChatUserId);
      }
    } else {
      alert('Failed to mark task as complete');
    }
  } catch (error) {
    console.error('Error marking task complete:', error);
    alert('Error marking task as complete');
  }
}

function quickAssignTask(traineeId, traineeName) {
  showTaskModal(traineeId, traineeName);
}

function showTaskModal(traineeId, traineeName) {
  const existingModal = document.getElementById('task-modal');
  if (existingModal) existingModal.remove();
  
  const modal = document.createElement('div');
  modal.id = 'task-modal';
  modal.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.8); z-index: 10000; display: flex; align-items: center; justify-content: center; padding: 20px;';
  
  modal.innerHTML = `
    <div style="background: linear-gradient(135deg, #1e293b, #0f172a); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 16px; width: 100%; max-width: 500px; box-shadow: 0 20px 60px rgba(0,0,0,0.5); animation: modalSlideIn 0.3s ease;">
      <div style="padding: 24px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); display: flex; align-items: center; justify-content: space-between;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center;">
            <i class="fas fa-tasks" style="color: white; font-size: 18px;"></i>
          </div>
          <div>
            <div style="font-size: 1.25rem; font-weight: 700; color: #e2e8f0;">Assign Task</div>
            <div style="font-size: 0.875rem; color: #94a3b8;">to ${escapeHtml(traineeName)}</div>
          </div>
        </div>
        <button onclick="closeTaskModal()" style="background: none; border: none; color: #94a3b8; font-size: 1.5rem; cursor: pointer; padding: 8px; transition: color 0.3s;">
          <i class="fas fa-times"></i>
        </button>
      </div>
      
      <form id="task-form" style="padding: 24px;">
        <div style="margin-bottom: 20px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 600; color: #e2e8f0; font-size: 0.875rem;">
            <i class="fas fa-clipboard-list"></i> Task Title
          </label>
          <input type="text" id="task-title" placeholder="e.g., Morning Cardio Workout" required style="width: 100%; padding: 12px 16px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; color: #e2e8f0; font-size: 0.95rem; outline: none; transition: all 0.3s;" />
        </div>
        
        <div style="margin-bottom: 20px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 600; color: #e2e8f0; font-size: 0.875rem;">
            <i class="fas fa-align-left"></i> Task Description
          </label>
          <textarea id="task-description" placeholder="Enter detailed instructions for the task..." rows="4" required style="width: 100%; padding: 12px 16px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; color: #e2e8f0; font-size: 0.95rem; outline: none; resize: vertical; transition: all 0.3s; font-family: inherit;"></textarea>
        </div>
        
        <div style="margin-bottom: 24px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 600; color: #e2e8f0; font-size: 0.875rem;">
            <i class="fas fa-flag"></i> Priority
          </label>
          <select id="task-priority" style="width: 100%; padding: 12px 16px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; color: #e2e8f0; font-size: 0.95rem; outline: none; cursor: pointer;">
            <option value="low">🟢 Low Priority</option>
            <option value="medium" selected>🟡 Medium Priority</option>
            <option value="high">🔴 High Priority</option>
          </select>
        </div>
        
        <div style="display: flex; gap: 12px;">
          <button type="button" onclick="closeTaskModal()" style="flex: 1; padding: 12px 20px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; color: #94a3b8; font-weight: 600; cursor: pointer; transition: all 0.3s;">
            Cancel
          </button>
          <button type="submit" style="flex: 1; padding: 12px 20px; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; transition: all 0.3s; display: flex; align-items: center; justify-content: center; gap: 8px;">
            <i class="fas fa-check"></i> Assign Task
          </button>
        </div>
      </form>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  setTimeout(() => document.getElementById('task-title').focus(), 100);
  
  document.getElementById('task-form').onsubmit = function(e) {
    e.preventDefault();
    submitTask(traineeId, traineeName);
  };
  
  const inputs = modal.querySelectorAll('input, textarea, select');
  inputs.forEach(input => {
    input.addEventListener('focus', function() {
      this.style.background = 'rgba(255, 255, 255, 0.08)';
      this.style.borderColor = 'rgba(99, 102, 241, 0.5)';
    });
    input.addEventListener('blur', function() {
      this.style.background = 'rgba(255, 255, 255, 0.05)';
      this.style.borderColor = 'rgba(255, 255, 255, 0.1)';
    });
  });
}

function closeTaskModal() {
  const modal = document.getElementById('task-modal');
  if (modal) modal.remove();
}

function submitTask(traineeId, traineeName) {
  const title = document.getElementById('task-title').value.trim();
  const description = document.getElementById('task-description').value.trim();
  const priority = document.getElementById('task-priority').value;
  
  if (!title || !description) {
    alert('Please fill in all fields');
    return;
  }
  
  const priorityEmoji = priority === 'high' ? '🔴' : priority === 'medium' ? '🟡' : '🟢';
  const taskMessage = `🎯 Task Assignment: ${title}\n\n${description}\n\nPriority: ${priorityEmoji} ${priority.toUpperCase()}`;
  
  const token = getCookie('auth_token');
  const submitBtn = document.querySelector('#task-form button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Assigning...';
  
  fetch('/chat/history/' + traineeId, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    credentials: 'include',
    body: JSON.stringify({
      message: taskMessage,
      isTask: true
    })
  })
  .then(response => response.json())
  .then(data => {
    if (data.success) {
      closeTaskModal();
      alert(`Task "${title}" assigned to ${traineeName} successfully!`);
    } else {
      alert('Failed to assign task: ' + (data.error || 'Unknown error'));
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fas fa-check"></i> Assign Task';
    }
  })
  .catch(error => {
    console.error('Error assigning task:', error);
    alert('Error assigning task: ' + error.message);
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<i class="fas fa-check"></i> Assign Task';
  });
}

function assignTaskFromChat() {
  if (!currentChatUserId || !currentChatUserName) {
    alert('Please select a trainee first');
    return;
  }
  
  showTaskModal(currentChatUserId, currentChatUserName);
}

function selecttrainerChat(trainerId, trainerName, specialty) {
  opentrainerChatModal(trainerId, trainerName, specialty);
}

function opentrainerChatModal(trainerId, trainerName, specialty) {
  const existingModal = document.getElementById('trainer-chat-modal');
  if (existingModal) existingModal.remove();
  
  const modal = document.createElement('div');
  modal.id = 'trainer-chat-modal';
  modal.style.cssText = 'position: fixed; inset: 0; background: rgba(0, 0, 0, 0.8); display: flex; align-items: center; justify-content: center; z-index: 9999; backdrop-filter: blur(4px); animation: fadeIn 0.3s ease;';
  
  modal.innerHTML = `
    <div style="background: #1a1f2e; border-radius: 16px; width: 90%; max-width: 800px; max-height: 80vh; display: flex; flex-direction: column; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5); border: 1px solid rgba(16, 185, 129, 0.3); animation: slideUp 0.3s ease;">
      <!-- Header -->
      <div style="padding: 20px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); display: flex; align-items: center; gap: 16px; background: linear-gradient(135deg, rgba(99, 102, 241, 0.1), rgba(139, 92, 246, 0.1));">
        <div style="width: 50px; height: 50px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 20px;">
          ${trainerName.charAt(0).toUpperCase()}
        </div>
        <div style="flex: 1;">
          <div style="font-size: 1.25rem; font-weight: 600; color: #e2e8f0;">${escapeHtml(trainerName)}</div>
          <div style="font-size: 0.875rem; color: #a78bfa;"><i class="fas fa-stethoscope"></i> ${escapeHtml(specialty)}</div>
        </div>
        <button onclick="closetrainerChatModal()" style="width: 36px; height: 36px; border-radius: 50%; background: rgba(239, 68, 68, 0.2); border: 1px solid rgba(239, 68, 68, 0.3); color: #f87171; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.3s ease;" onmouseenter="this.style.background='rgba(239, 68, 68, 0.3)'" onmouseleave="this.style.background='rgba(239, 68, 68, 0.2)'">
          <i class="fas fa-times"></i>
        </button>
      </div>
      
      <!-- Messages -->
      <div id="trainer-chat-messages" style="flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 12px; background: rgba(0, 0, 0, 0.2);">
        <div style="text-align: center; color: #94a3b8; padding: 40px;">
          <i class="fas fa-spinner fa-spin" style="font-size: 2rem; margin-bottom: 12px;"></i>
          <p>Loading messages...</p>
        </div>
      </div>
      
      <!-- Input -->
      <div style="padding: 16px; border-top: 1px solid rgba(255, 255, 255, 0.1); background: rgba(255, 255, 255, 0.02);">
        <div style="display: flex; gap: 12px;">
          <input 
            type="text" 
            id="trainer-chat-input" 
            placeholder="Type your message..."
            style="flex: 1; padding: 12px 16px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 20px; color: #e2e8f0; font-size: 14px; outline: none;"
            onkeypress="if(event.key==='Enter') sendtrainerMessage('${trainerId}')"
          />
          <button 
            onclick="sendtrainerMessage('${trainerId}')"
            style="width: 46px; height: 46px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.3s ease; font-size: 16px;"
            onmouseenter="this.style.transform='scale(1.1)'"
            onmouseleave="this.style.transform='scale(1)'"
          >
            <i class="fas fa-paper-plane"></i>
          </button>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  window.currenttrainerChatId = trainerId;
  
  loadtrainerChatHistory(trainerId);
  
  inittrainerChatSocket(trainerId);
}

function closetrainerChatModal() {
  const modal = document.getElementById('trainer-chat-modal');
  if (modal) modal.remove();
  
  if (window.trainerChatSocket) {
    window.trainerChatSocket.disconnect();
    window.trainerChatSocket = null;
  }
  window.currenttrainerChatId = null;
}

async function loadtrainerChatHistory(trainerId) {
  const container = document.getElementById('trainer-chat-messages');
  
  try {
    const token = getCookie('auth_token');
    const response = await fetch(`/chat/history/${trainerId}`, {
      headers: { 'Authorization': `Bearer ${token}` },
      credentials: 'include'
    });
    
    if (response.ok) {
      const data = await response.json();
      const messages = data.messages || [];
      
      const chatMessages = messages.filter(msg => !msg.isTask);
      container.innerHTML = '';
      
      if (chatMessages.length === 0) {
        container.innerHTML = `
          <div style="text-align: center; padding: 40px; color: #64748b;">
            <i class="fas fa-comments" style="font-size: 2.5rem; margin-bottom: 12px; opacity: 0.3;"></i>
            <p>No messages yet. Start the conversation!</p>
          </div>
        `;
      } else {
        chatMessages.forEach(msg => displaytrainerChatMessage(msg));
        container.scrollTop = container.scrollHeight;
      }
    }
  } catch (error) {
    console.error('Error loading chat history:', error);
    container.innerHTML = `
      <div style="text-align: center; padding: 40px; color: #ef4444;">
        <i class="fas fa-exclamation-triangle"></i>
        <p>Error loading messages</p>
      </div>
    `;
  }
}

function displaytrainerChatMessage(message) {
  if (message.isTask) return;
  
  const container = document.getElementById('trainer-chat-messages');
  if (!container) return;
  
  const currentUserId = getCookie('auth_token');
  const isSent = message.sender._id !== window.currenttrainerChatId;
  
  const messageDiv = document.createElement('div');
  messageDiv.style.cssText = `display: flex; gap: 10px; align-items: flex-start; ${isSent ? 'flex-direction: row-reverse;' : ''}`;
  
  const avatar = document.createElement('div');
  avatar.style.cssText = `width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, ${isSent ? '#10b981, #06b6d4' : '#6366f1, #8b5cf6'}); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 14px; flex-shrink: 0;`;
  avatar.textContent = message.sender.name.charAt(0).toUpperCase();
  
  const content = document.createElement('div');
  content.style.cssText = 'max-width: 70%;';
  
  const bubble = document.createElement('div');
  bubble.style.cssText = `background: ${isSent ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(6, 182, 212, 0.2))' : 'rgba(255, 255, 255, 0.05)'}; padding: 10px 14px; border-radius: 12px; color: #e2e8f0; word-wrap: break-word; border: 1px solid rgba(255, 255, 255, 0.1);`;
  bubble.textContent = message.message;
  
  const time = document.createElement('div');
  time.style.cssText = 'font-size: 0.7rem; color: #64748b; margin-top: 4px; padding: 0 4px;';
  time.textContent = new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  content.appendChild(bubble);
  content.appendChild(time);
  
  messageDiv.appendChild(avatar);
  messageDiv.appendChild(content);
  container.appendChild(messageDiv);
}

function inittrainerChatSocket(trainerId) {
  const token = getCookie('auth_token');
  if (!token) return;
  
  window.trainerChatSocket = io({
    auth: { token }
  });
  
  window.trainerChatSocket.on('connect', () => {
    console.log('Connected to trainer chat');
    window.trainerChatSocket.emit('join_chat', trainerId);
  });
  
  window.trainerChatSocket.on('message', (message) => {
    if (message.sender === trainerId || message.receiver === trainerId) {
      displaytrainerChatMessage(message);
      const container = document.getElementById('trainer-chat-messages');
      if (container) container.scrollTop = container.scrollHeight;
    }
  });
}

async function sendtrainerMessage(trainerId) {
  const input = document.getElementById('trainer-chat-input');
  const message = input.value.trim();
  
  if (!message) return;
  
  try {
    const token = getCookie('auth_token');
    const response = await fetch(`/chat/history/${trainerId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      credentials: 'include',
      body: JSON.stringify({ message })
    });
    
    if (response.ok) {
      const data = await response.json();
      input.value = '';
      
      if (window.trainerChatSocket) {
        window.trainerChatSocket.emit('message', data.message);
      }
      
      displaytrainerChatMessage(data.message);
      
      const container = document.getElementById('trainer-chat-messages');
      if (container) container.scrollTop = container.scrollHeight;
    }
  } catch (error) {
    console.error('Error sending message:', error);
    alert('Failed to send message');
  }
}

async function marktrainerTaskComplete(messageId) {
  try {
    const token = getCookie('auth_token');
    const response = await fetch(`/chat/task/${messageId}/complete`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      credentials: 'include'
    });
    
    if (response.ok) {
      loadtrainerChatHistory(window.currenttrainerChatId);
    } else {
      alert('Failed to mark task as complete');
    }
  } catch (error) {
    console.error('Error marking task complete:', error);
    alert('Error marking task as complete');
  }
}

function showSubscriptionPlans(trainerId, name, specialty, sevenDayPrice, oneMonthPrice, threeMonthPrice) {
  const modalHTML = `
    <div id="subscription-modal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0.7); display: flex; align-items: center; justify-content: center; z-index: 10000; backdrop-filter: blur(5px);">
      <div style="background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%); border-radius: 24px; padding: 32px; max-width: 800px; width: 90%; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5); border: 1px solid rgba(139, 92, 246, 0.3);">
        <!-- Header -->
        <div style="text-align: center; margin-bottom: 32px;">
          <div style="width: 80px; height: 80px; margin: 0 auto 16px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 32px;">
            ${name.charAt(0).toUpperCase()}
          </div>
          <h2 style="margin: 0 0 8px 0; color: #e2e8f0; font-size: 1.75rem;">Subscribe to Dr. ${escapeHtml(name)}</h2>
          <p style="margin: 0; color: #a78bfa; font-size: 1rem;"><i class="fas fa-stethoscope"></i> ${escapeHtml(specialty)}</p>
        </div>

        <!-- Plans Grid -->
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 24px;">
          <!-- 7-Day Plan -->
          <div style="background: rgba(255, 255, 255, 0.05); border: 2px solid rgba(139, 92, 246, 0.3); border-radius: 16px; padding: 24px; text-align: center; transition: all 0.3s ease; cursor: pointer;" onclick="this.style.transform='scale(0.98)'" onmouseenter="this.style.borderColor='#8b5cf6'; this.style.transform='scale(1.05)'" onmouseleave="this.style.borderColor='rgba(139, 92, 246, 0.3)'; this.style.transform='scale(1)'">
            <div style="background: linear-gradient(135deg, #ec4899, #f43f5e); width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px;">
              <i class="fas fa-calendar-day" style="color: white; font-size: 20px;"></i>
            </div>
            <h3 style="margin: 0 0 8px 0; color: #e2e8f0; font-size: 1.25rem;">7 Days</h3>
            <p style="margin: 0 0 16px 0; color: #94a3b8; font-size: 0.875rem;">Quick Consultation</p>
            <div style="margin-bottom: 16px;">
              <span style="color: #10b981; font-size: 2rem; font-weight: bold;">₹${sevenDayPrice}</span>
            </div>
            <button onclick="purchaseSubscription('${trainerId}', '7-day', ${sevenDayPrice}, '${escapeQuotes(name)}')" style="width: 100%; padding: 10px; background: linear-gradient(135deg, #ec4899, #f43f5e); color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; transition: all 0.3s ease;">
              Buy Now
            </button>
          </div>

          <!-- 1-Month Plan -->
          <div style="background: rgba(139, 92, 246, 0.1); border: 2px solid #8b5cf6; border-radius: 16px; padding: 24px; text-align: center; transition: all 0.3s ease; cursor: pointer; position: relative; transform: scale(1.05);" onclick="this.style.transform='scale(1.03)'" onmouseenter="this.style.transform='scale(1.08)'" onmouseleave="this.style.transform='scale(1.05)'">
            <div style="position: absolute; top: -12px; right: 16px; background: linear-gradient(135deg, #f59e0b, #f97316); color: white; padding: 4px 12px; border-radius: 12px; font-size: 0.75rem; font-weight: 700; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);">
              POPULAR
            </div>
            <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px;">
              <i class="fas fa-calendar-alt" style="color: white; font-size: 20px;"></i>
            </div>
            <h3 style="margin: 0 0 8px 0; color: #e2e8f0; font-size: 1.25rem;">1 Month</h3>
            <p style="margin: 0 0 16px 0; color: #94a3b8; font-size: 0.875rem;">Standard Care</p>
            <div style="margin-bottom: 16px;">
              <span style="color: #10b981; font-size: 2rem; font-weight: bold;">₹${oneMonthPrice}</span>
            </div>
            <button onclick="purchaseSubscription('${trainerId}', '1-month', ${oneMonthPrice}, '${escapeQuotes(name)}')" style="width: 100%; padding: 10px; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; transition: all 0.3s ease; box-shadow: 0 4px 12px rgba(139, 92, 246, 0.4);">
              Buy Now
            </button>
          </div>

          <!-- 3-Month Plan -->
          <div style="background: rgba(255, 255, 255, 0.05); border: 2px solid rgba(139, 92, 246, 0.3); border-radius: 16px; padding: 24px; text-align: center; transition: all 0.3s ease; cursor: pointer;" onclick="this.style.transform='scale(0.98)'" onmouseenter="this.style.borderColor='#8b5cf6'; this.style.transform='scale(1.05)'" onmouseleave="this.style.borderColor='rgba(139, 92, 246, 0.3)'; this.style.transform='scale(1)'">
            <div style="background: linear-gradient(135deg, #10b981, #06b6d4); width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px;">
              <i class="fas fa-calendar-check" style="color: white; font-size: 20px;"></i>
            </div>
            <h3 style="margin: 0 0 8px 0; color: #e2e8f0; font-size: 1.25rem;">3 Months</h3>
            <p style="margin: 0 0 16px 0; color: #94a3b8; font-size: 0.875rem;">Extended Care</p>
            <div style="margin-bottom: 16px;">
              <span style="color: #10b981; font-size: 2rem; font-weight: bold;">₹${threeMonthPrice}</span>
              <p style="margin: 4px 0 0 0; color: #10b981; font-size: 0.75rem;">Best Value</p>
            </div>
            <button onclick="purchaseSubscription('${trainerId}', '3-month', ${threeMonthPrice}, '${escapeQuotes(name)}')" style="width: 100%; padding: 10px; background: linear-gradient(135deg, #10b981, #06b6d4); color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; transition: all 0.3s ease;">
              Buy Now
            </button>
          </div>
        </div>

        <!-- Close Button -->
        <button onclick="closeSubscriptionModal()" style="width: 100%; padding: 12px; background: rgba(255, 255, 255, 0.1); color: #e2e8f0; border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 8px; font-weight: 600; cursor: pointer; transition: all 0.3s ease;">
          <i class="fas fa-times"></i> Close
        </button>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeSubscriptionModal() {
  const modal = document.getElementById('subscription-modal');
  if (modal) {
    modal.remove();
  }
}

async function purchaseSubscription(trainerId, plan, price, trainerName) {
  try {
    const token = getCookie('auth_token');
    const response = await fetch('/subscriptions/purchase', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      credentials: 'include',
      body: JSON.stringify({ trainerId, plan })
    });

    const data = await response.json();

    if (response.ok) {
      closeSubscriptionModal();

      const successHTML = `
        <div id="success-toast" style="position: fixed; top: 24px; right: 24px; background: linear-gradient(135deg, #10b981, #06b6d4); color: white; padding: 20px 24px; border-radius: 12px; box-shadow: 0 8px 24px rgba(16, 185, 129, 0.4); z-index: 10001; display: flex; align-items: center; gap: 12px; animation: slideIn 0.3s ease;">
          <i class="fas fa-check-circle" style="font-size: 24px;"></i>
          <div>
            <p style="margin: 0; font-weight: 700; font-size: 1rem;">Subscription Activated!</p>
            <p style="margin: 4px 0 0 0; font-size: 0.875rem; opacity: 0.9;">You can now consult with Dr. ${escapeHtml(trainerName)}</p>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', successHTML);

      setTimeout(() => {
        const toast = document.getElementById('success-toast');
        if (toast) toast.remove();
      }, 4000);

      loadSubscriptions();
      loadContacts();
    } else {
      alert(data.message || 'Failed to purchase subscription');
    }
  } catch (error) {
    console.error('Error purchasing subscription:', error);
    alert('Error purchasing subscription. Please try again.');
  }
}

async function selecttrainerChat(trainerId, trainerName, specialty) {
  try {
    const token = getCookie('auth_token');
    const checkResponse = await fetch(`/subscriptions/check/${trainerId}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      },
      credentials: 'include'
    });

    const checkData = await checkResponse.json();

    if (!checkData.hasSubscription) {
      const messageHTML = `
        <div id="subscription-required-toast" style="position: fixed; top: 24px; right: 24px; background: linear-gradient(135deg, #f59e0b, #f97316); color: white; padding: 20px 24px; border-radius: 12px; box-shadow: 0 8px 24px rgba(245, 158, 11, 0.4); z-index: 10001; display: flex; align-items: center; gap: 12px;">
          <i class="fas fa-exclamation-triangle" style="font-size: 24px;"></i>
          <div>
            <p style="margin: 0; font-weight: 700; font-size: 1rem;">Subscription Required</p>
            <p style="margin: 4px 0 0 0; font-size: 0.875rem; opacity: 0.9;">Please subscribe to consult with this trainer</p>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', messageHTML);

      setTimeout(() => {
        const toast = document.getElementById('subscription-required-toast');
        if (toast) toast.remove();
      }, 4000);

      return;
    }

    if (typeof openChat === 'function') {
      openChat(trainerId, trainerName);
    } else {
      console.error('openChat function not found');
      alert('Unable to open chat. Please refresh the page.');
    }
  } catch (error) {
    console.error('Error checking subscription:', error);
    alert('Error checking subscription status');
  }
}
