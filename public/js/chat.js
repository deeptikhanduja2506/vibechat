const { socket, user, token } = initSocket();

const savedTheme = localStorage.getItem('theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);

const urlParams = new URLSearchParams(window.location.search);
const targetId = urlParams.get('id');
const receiverName = urlParams.get('name');
const receiverImg = urlParams.get('img');
const isGroup = urlParams.get('isGroup') === 'true';

if (!targetId) window.location.href = 'home.html';

document.getElementById('chatUserName').textContent = receiverName;
document.getElementById('chatUserImg').src = receiverImg;

const messageContainer = document.getElementById('messageContainer');
const messageInput = document.getElementById('messageInput');
const typingIndicator = document.getElementById('typingIndicator');
const fileInput = document.getElementById('fileInput');
const attachBtn = document.getElementById('attachBtn');
const filePreview = document.getElementById('filePreview');
const disappearBtn = document.getElementById('disappearBtn');
const editBanner = document.getElementById('editBanner');
const cancelEditBtn = document.getElementById('cancelEditBtn');

let isDisappearing = false;
let editingMessageId = null;

if (isGroup) {
  socket.emit('join_group', targetId);
}

disappearBtn.onclick = () => {
  isDisappearing = !isDisappearing;
  disappearBtn.classList.toggle('active');
  if(isDisappearing) alert("Disappearing messages activated. Messages disappear 10s after being seen.");
};

function formatTime(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function appendMessage(msgObj, type) {
  const existing = document.getElementById(`msg-wrap-${msgObj._id}`);
  if (existing) existing.remove();

  const wrapper = document.createElement('div');
  wrapper.id = `msg-wrap-${msgObj._id}`;
  wrapper.classList.add('message-wrapper', type);
  
  if (msgObj.isDeleted) {
    wrapper.innerHTML = `<div class="message deleted">This message was deleted</div>`;
    messageContainer.appendChild(wrapper);
    return;
  }

  let content = '';
  if (msgObj.messageType === 'image') {
    content = `<img src="${msgObj.fileUrl}" alt="Attachment">`;
    if (msgObj.message) content += `<p style="margin-top:5px">${msgObj.message}</p>`;
  } else if (msgObj.messageType === 'pdf') {
    content = `<a href="${msgObj.fileUrl}" target="_blank" style="color:var(--text-main); text-decoration:underline;">📄 View PDF</a>`;
    if (msgObj.message) content += `<p style="margin-top:5px">${msgObj.message}</p>`;
  } else if (msgObj.messageType === 'docx') {
    content = `<a href="${msgObj.fileUrl}" download style="color:var(--text-main); text-decoration:underline;">📝 Download DOCX</a>`;
    if (msgObj.message) content += `<p style="margin-top:5px">${msgObj.message}</p>`;
  } else {
    content = msgObj.message;
  }

  const editedSpan = msgObj.isEdited ? '<span style="font-size:0.7rem; color:var(--text-muted); margin-left:5px;">(edited)</span>' : '';
  const disappearSpan = msgObj.isDisappearing ? '<span title="Disappearing Message" style="font-size:0.8rem">⏱️</span> ' : '';

  const ticks = type === 'sent' && targetId !== 'AI_ASSISTANT' ? `<span class="read-receipt ${msgObj.seenStatus ? 'seen' : ''}" id="receipt-${msgObj._id}">${msgObj.seenStatus ? '✓✓' : '✓'}</span>` : '';

  let actions = '';
  if (type === 'sent' && !msgObj.isDisappearing) { // Don't allow editing/deleting disappearing msgs for simplicity
    actions = `
      <div class="msg-actions">
        <button onclick="startEdit('${msgObj._id}', \`${msgObj.message || ''}\`)">Edit</button>
        <button onclick="deleteMsg('${msgObj._id}')" style="color:var(--danger)">Delete</button>
      </div>
    `;
  }

  wrapper.innerHTML = `
    <div class="message ${type}">${disappearSpan}${content}${editedSpan}</div>
    <div class="msg-meta">
      ${formatTime(msgObj.createdAt || new Date())}
      ${ticks}
    </div>
    ${actions}
  `;
  messageContainer.appendChild(wrapper);

  if (msgObj.isDisappearing && msgObj.seenStatus) {
    // If we receive a seen disappearing message, start UI timer to hide it
    setTimeout(() => {
      wrapper.style.display = 'none';
    }, 10000);
  }
}

function scrollToBottom() {
  messageContainer.scrollTop = messageContainer.scrollHeight;
}

window.startEdit = (id, oldText) => {
  editingMessageId = id;
  messageInput.value = oldText;
  editBanner.style.display = 'flex';
  messageInput.focus();
};

cancelEditBtn.onclick = () => {
  editingMessageId = null;
  messageInput.value = '';
  editBanner.style.display = 'none';
};

window.deleteMsg = async (id) => {
  if(!confirm('Delete this message?')) return;
  try {
    const res = await fetch(`/api/chat/message/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const deletedMessage = await res.json();
    appendMessage(deletedMessage, 'sent');
    
    socket.emit('delete_message', {
      receiverId: !isGroup ? targetId : null,
      conversationId: isGroup ? targetId : null,
      deletedMessage
    });
  } catch(err) { console.error(err); }
};

// Load historical messages
async function loadMessages() {
  if (targetId === 'AI_ASSISTANT') {
    appendMessage({ _id:'1', message: 'Hello! How can I assist you today?', senderId: 'AI_ASSISTANT', messageType:'text', createdAt: new Date() }, 'received');
    return;
  }

  try {
    const res = await fetch(`/api/chat/messages/${targetId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const messages = await res.json();
    
    let unreadIds = [];

    messages.forEach(msg => {
      const type = msg.senderId === user._id ? 'sent' : 'received';
      appendMessage(msg, type);

      if (type === 'received' && !msg.seenStatus) {
        unreadIds.push(msg._id);
      }
    });

    scrollToBottom();

    if (unreadIds.length > 0) {
      await fetch('/api/chat/messages/seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ messageIds: unreadIds })
      });
      socket.emit('messages_seen', { senderId: targetId, receiverId: user._id, messageIds: unreadIds });
      
      // Check for disappearing messages and hide them after 10s
      messages.forEach(msg => {
        if (msg.isDisappearing && unreadIds.includes(msg._id)) {
           setTimeout(() => {
             const w = document.getElementById(`msg-wrap-${msg._id}`);
             if (w) w.style.display = 'none';
           }, 10000);
        }
      });
    }

  } catch (err) {
    console.error('Error loading messages');
  }
}
loadMessages();

attachBtn.onclick = () => fileInput.click();
fileInput.onchange = () => {
  if (fileInput.files.length > 0) {
    filePreview.style.display = 'block';
    filePreview.textContent = fileInput.files[0].name;
  } else {
    filePreview.style.display = 'none';
  }
};

document.getElementById('chatForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = messageInput.value.trim();
  
  if (editingMessageId) {
    // Edit flow
    try {
      const res = await fetch(`/api/chat/message/${editingMessageId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ message: text })
      });
      const updatedMessage = await res.json();
      
      editingMessageId = null;
      editBanner.style.display = 'none';
      messageInput.value = '';
      
      appendMessage(updatedMessage, 'sent');
      socket.emit('edit_message', {
        receiverId: !isGroup ? targetId : null,
        conversationId: isGroup ? targetId : null,
        updatedMessage
      });
    } catch(err) { console.error(err); }
    return;
  }

  // Normal Send Flow
  const file = fileInput.files[0];
  if (!text && !file) return;

  const formData = new FormData();
  if (text) formData.append('message', text);
  if (file) formData.append('file', file);
  
  if (targetId === 'AI_ASSISTANT') formData.append('receiverId', targetId);
  else if (isGroup) formData.append('conversationId', targetId);
  else formData.append('receiverId', targetId);

  if (isDisappearing) formData.append('isDisappearing', 'true');

  messageInput.value = '';
  fileInput.value = '';
  filePreview.style.display = 'none';

  try {
    const res = await fetch('/api/chat/message', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData
    });
    
    const savedMessage = await res.json();
    appendMessage(savedMessage, 'sent');
    scrollToBottom();

    if (targetId === 'AI_ASSISTANT') {
      socket.emit('ai_message', { message: text });
    } else {
      socket.emit('send_message', {
        receiverId: !isGroup ? targetId : null,
        conversationId: isGroup ? targetId : null,
        savedMessage
      });
    }
  } catch (err) {
    console.error('Failed to send message', err);
  }
});

socket.on('receive_message', (data) => {
  const belongsHere = (data.senderId === 'AI_ASSISTANT' && targetId === 'AI_ASSISTANT') || (isGroup ? (data.conversationId === targetId) : (data.senderId === targetId));
  
  if (belongsHere) {
    appendMessage(data, 'received');
    scrollToBottom();

    if (data.senderId !== 'AI_ASSISTANT') {
      fetch('/api/chat/messages/seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ messageIds: [data._id] })
      });
      socket.emit('messages_seen', { senderId: data.senderId, receiverId: user._id, messageIds: [data._id] });

      if (data.isDisappearing) {
         setTimeout(() => {
           const w = document.getElementById(`msg-wrap-${data._id}`);
           if (w) w.style.display = 'none';
         }, 10000);
      }
    }
  }
});

socket.on('message_edited', (data) => {
  const belongsHere = isGroup ? (data.conversationId === targetId) : (data.senderId === targetId);
  if (belongsHere) appendMessage(data, 'received');
});

socket.on('message_deleted', (data) => {
  const belongsHere = isGroup ? (data.conversationId === targetId) : (data.senderId === targetId);
  if (belongsHere) appendMessage(data, 'received');
});

socket.on('update_seen_status', (data) => {
  if (data.receiverId === targetId) {
    data.messageIds.forEach(id => {
      const receipt = document.getElementById(`receipt-${id}`);
      if(receipt) {
        receipt.textContent = '✓✓';
        receipt.classList.add('seen');
      }
      // If the message is disappearing and we just found out the other person saw it,
      // start the 10s timer on our UI too.
      const wrap = document.getElementById(`msg-wrap-${id}`);
      if (wrap && wrap.innerHTML.includes('⏱️')) {
        setTimeout(() => wrap.style.display = 'none', 10000);
      }
    });
  }
});

let typingTimeout;
messageInput.addEventListener('input', () => {
  if(targetId === 'AI_ASSISTANT') return;
  socket.emit('typing', { 
    receiverId: !isGroup ? targetId : null,
    conversationId: isGroup ? targetId : null,
    senderName: user.username 
  });
});

socket.on('display_typing', (data) => {
  typingIndicator.textContent = `${data.senderName} is typing...`;
  typingIndicator.style.display = 'block';
  
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    typingIndicator.style.display = 'none';
  }, 1500);
});

const emojiBtn = document.getElementById('emojiBtn');
const emojiPickerContainer = document.getElementById('emojiPickerContainer');
const emojiPicker = document.querySelector('emoji-picker');

emojiBtn.addEventListener('click', () => {
  emojiPickerContainer.style.display = emojiPickerContainer.style.display === 'none' ? 'block' : 'none';
});

emojiPicker.addEventListener('emoji-click', event => {
  messageInput.value += event.detail.unicode;
  emojiPickerContainer.style.display = 'none';
  messageInput.focus();
});

document.addEventListener('click', (e) => {
  if (!emojiPickerContainer.contains(e.target) && e.target !== emojiBtn) {
    emojiPickerContainer.style.display = 'none';
  }
});
