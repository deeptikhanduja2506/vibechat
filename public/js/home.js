const { socket, user, token } = initSocket();

const themeToggle = document.getElementById('themeToggle');
const savedTheme = localStorage.getItem('theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const newTheme = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme);
});

let allList = [];
let allUsersRaw = [];
let unreadMap = {};

document.addEventListener('DOMContentLoaded', async () => {
  document.getElementById('myProfile').innerHTML = `
    <img src="${user.profileImage}" alt="Profile">
    <h3 style="font-size: 1rem;">${user.username}</h3>
  `;

  document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'login.html';
  });

  try {
    const [userRes, groupRes, unreadRes] = await Promise.all([
      fetch('/api/chat/users', { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch('/api/chat/groups', { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch('/api/chat/unread', { headers: { 'Authorization': `Bearer ${token}` } })
    ]);
    
    allUsersRaw = await userRes.json();
    const groups = await groupRes.json();
    const unreadData = await unreadRes.json();
    
    unreadData.forEach(item => { unreadMap[item._id] = item.count; });

    // AI Assistant
    const aiBot = {
      _id: 'AI_ASSISTANT',
      isGroup: false,
      _linkId: 'AI_ASSISTANT',
      display: 'AI Assistant',
      profileImage: 'https://ui-avatars.com/api/?name=AI&background=0D8ABC&color=fff'
    };

    allList = [
      aiBot,
      ...allUsersRaw.map(u => ({ ...u, isGroup: false, _linkId: u._id, display: u.fullName })),
      ...groups.map(g => ({ ...g, isGroup: true, _linkId: g._id, display: g.groupName, profileImage: g.groupImage, admin: g.groupAdmin, participants: g.participants }))
    ];

    renderList(allList);
    
    // Populate Create Group Modal
    const select = document.getElementById('groupUsersSelect');
    select.innerHTML = allUsersRaw.map(u => `<option value="${u._id}">${u.fullName} (@${u.username})</option>`).join('');

    document.getElementById('searchInput').addEventListener('input', (e) => {
      const val = e.target.value.toLowerCase();
      const filtered = allList.filter(item => item.display.toLowerCase().includes(val));
      renderList(filtered);
    });

  } catch (error) {
    console.error("Failed to load list", error);
  }

  // Create Group Modal Logic
  const modal = document.getElementById('groupModal');
  document.getElementById('createGroupBtn').onclick = () => modal.style.display = 'flex';
  document.getElementById('closeGroupBtn').onclick = () => modal.style.display = 'none';
  
  document.getElementById('submitGroupBtn').onclick = async () => {
    const name = document.getElementById('groupNameInput').value;
    const select = document.getElementById('groupUsersSelect');
    const selectedUsers = Array.from(select.selectedOptions).map(opt => opt.value);
    
    if(!name || selectedUsers.length === 0) return alert('Name and at least 1 user required');

    try {
      const res = await fetch('/api/chat/group/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ groupName: name, participants: selectedUsers })
      });
      if(res.ok) window.location.reload();
    } catch(err) { console.error(err); }
  };
});

// Manage Group Logic
let currentManageGroupId = null;
function openManageGroup(groupId) {
  currentManageGroupId = groupId;
  const group = allList.find(g => g._id === groupId);
  if (!group) return;

  const modal = document.getElementById('manageGroupModal');
  const partList = document.getElementById('groupParticipantsList');
  const addSelect = document.getElementById('addUserSelect');

  partList.innerHTML = group.participants.map(p => `
    <li style="display:flex; justify-content:space-between; margin-bottom:5px; border-bottom:1px solid var(--border-color); padding-bottom:5px;">
      ${p.username} 
      ${p._id !== user._id ? `<button onclick="removeUser('${groupId}', '${p._id}')" style="color:red; background:none; border:none; cursor:pointer;">Remove</button>` : '(You)'}
    </li>
  `).join('');

  // Populate Add User select with users not in group
  const notInGroup = allUsersRaw.filter(u => !group.participants.find(p => p._id === u._id));
  addSelect.innerHTML = notInGroup.map(u => `<option value="${u._id}">${u.username}</option>`).join('');

  modal.style.display = 'flex';
}

document.getElementById('closeManageGroupBtn').onclick = () => document.getElementById('manageGroupModal').style.display = 'none';

document.getElementById('submitAddUserBtn').onclick = async () => {
  const select = document.getElementById('addUserSelect');
  const userId = select.value;
  if (!userId) return;
  try {
    const res = await fetch('/api/chat/group/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ groupId: currentManageGroupId, userId })
    });
    if (res.ok) window.location.reload();
  } catch(err) { console.error(err); }
};

window.removeUser = async (groupId, userId) => {
  try {
    const res = await fetch('/api/chat/group/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ groupId, userId })
    });
    if (res.ok) window.location.reload();
  } catch(err) { console.error(err); }
};


let onlineUserIds = [];

socket.on('update_online_users', (users) => {
  onlineUserIds = users;
  document.querySelectorAll('.status-indicator').forEach(indicator => {
    const id = indicator.getAttribute('data-id');
    if (onlineUserIds.includes(id)) {
      indicator.classList.add('online');
    } else {
      indicator.classList.remove('online');
    }
  });
});

function renderList(list) {
  const container = document.getElementById('userList');
  container.innerHTML = list.map(item => {
    const qs = item.isGroup 
      ? `?id=${item._linkId}&name=${encodeURIComponent(item.display)}&img=${encodeURIComponent(item.profileImage)}&isGroup=true`
      : `?id=${item._linkId}&name=${encodeURIComponent(item.display)}&img=${encodeURIComponent(item.profileImage)}`;
    
    const unreadCount = unreadMap[item._id] ? `<span class="unread-badge">${unreadMap[item._id]}</span>` : '';
    // Allow ANY group participant to manage the group (No Admin check)
    const adminCog = item.isGroup ? `<button onclick="event.preventDefault(); openManageGroup('${item._id}')" style="background:none; border:none; color:var(--text-muted); cursor:pointer; font-size:1.2rem;">⚙️</button>` : '';

    return `
    <a href="chat.html${qs}" class="user-item">
      <img src="${item.profileImage}" alt="Pic" style="width: 50px; height: 50px; border-radius: 50%;">
      <div style="flex: 1; display:flex; align-items:center; justify-content:space-between;">
        <div>
          <h4 style="margin-bottom: 4px;">${item.display} ${item.isGroup ? '<span style="font-size:0.7rem; background:var(--primary-color); color:white; padding:2px 6px; border-radius:10px;">Group</span>' : ''}</h4>
        </div>
        ${adminCog}
      </div>
      ${!item.isGroup && item._id !== 'AI_ASSISTANT' ? `<div class="status-indicator ${onlineUserIds.includes(item._id) ? 'online' : ''}" data-id="${item._id}"></div>` : ''}
      ${unreadCount}
    </a>
  `}).join('');
}
