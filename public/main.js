// Frontend logic: search, map, chef list, signup modal, realtime updates
const socket = io();

let navigationHistory = ['home'];
let currentSection = 'home';

// Page switching function
function showSection(sectionName) {
  if (sectionName !== currentSection) {
    navigationHistory.push(sectionName);
  }
  currentSection = sectionName;
  updateBackButton();
  
  document.querySelectorAll('.page-section').forEach(s => s.classList.add('hidden'));
  document.getElementById(sectionName + 'Section').classList.remove('hidden');
  window.scrollTo(0, 0);
  
  if (sectionName === 'chefs') {
    loadChefs();
  } else if (sectionName === 'sessions') {
    loadSessions();
  } else if (sectionName === 'map') {
    initMapFullscreen();
  }
}

function goBack() {
  if (navigationHistory.length > 1) {
    navigationHistory.pop();
    const previousSection = navigationHistory[navigationHistory.length - 1];
    currentSection = previousSection;
    updateBackButton();
    
    document.querySelectorAll('.page-section').forEach(s => s.classList.add('hidden'));
    document.getElementById(previousSection + 'Section').classList.remove('hidden');
    window.scrollTo(0, 0);
  }
}

function updateBackButton() {
  const backBtn = document.getElementById('backBtn');
  if (navigationHistory.length > 1) {
    backBtn.classList.remove('hidden');
  } else {
    backBtn.classList.add('hidden');
  }
}

async function loadChefs(){
  const res = await fetch('/api/chefs');
  const chefs = await res.json();
  const out = document.getElementById('chefsContainer');
  out.innerHTML = '';
  chefs.forEach(c => {
    const el = document.createElement('div');
    el.className = 'chef-card';
    el.dataset.chefId = c.id;
    el.innerHTML = `
      <img src="${c.avatar}" alt="${c.name}" />
      <div class="chef-meta">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <h4 style="margin:0">${c.name}</h4>
          <span class="chef-status-indicator" style="font-size:12px">🔴 Offline</span>
        </div>
        <div style="color:var(--muted)">${c.cuisine} • ${c.location?.city || ''}, ${c.location?.country || ''}</div>
        <p style="margin-top:6px">${c.bio || ''}</p>
      </div>
    `;
    out.appendChild(el);
  });
}

async function loadSessions(){
  const cuisines = ['chinese','mexican','italian','indian','thai','japanese','korean','vietnamese','spanish','greek','lebanese','french','portuguese'];
  const container = document.getElementById('sessionsContainer');
  container.innerHTML = '';
  for (const c of cuisines){
    try{
      const res = await fetch('/api/search?q=' + encodeURIComponent(c));
      const json = await res.json();
      const sessions = (json.sessions || []).map(s => ({...s, cuisine: c}));
      if (sessions.length){
        const section = document.createElement('div');
        section.innerHTML = `<h3 style="margin-top:12px">${c.charAt(0).toUpperCase()+c.slice(1)} Sessions</h3>`;
        sessions.forEach(s => {
          const el = document.createElement('div');
          el.className = 'session-item';
          el.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:start">
              <div style="flex:1">
                <h4 style="margin:0 0 8px 0">${s.title}</h4>
                <div style="color:var(--muted)">${s.description} • ${s.duration || ''}</div>
              </div>
              <div style="display:flex;gap:8px">
                <button class="btn ghost" onclick="showSessionComments('${s.id || s.title}', '${s.title.replace(/'/g,"\\'")}');return false" style="white-space:nowrap;padding:6px 12px;font-size:12px">💬 Comments</button>
                <button class="btn orange" onclick="showDetail('${s.title.replace(/'/g,"\\'")}', '${s.description.replace(/'/g,"\\'")}', 'session', '${(s.duration || '').replace(/'/g,"\\'")}');return false" style="white-space:nowrap;padding:6px 12px;font-size:12px">Enroll</button>
              </div>
            </div>
          `;
          section.appendChild(el);
        });
        container.appendChild(section);
      }
    } catch(err){ console.error(err); }
  }
}

let mapFullscreenInitialized = false;
let mapFullscreen = null;

async function initMapFullscreen(){
  if (mapFullscreenInitialized) return;
  mapFullscreenInitialized = true;
  
  mapFullscreen = L.map('mapFullscreen', { zoomControl: true }).setView([20, 0], 2);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
  }).addTo(mapFullscreen);

  const res = await fetch('/api/chefs');
  const chefs = await res.json();

  chefs.forEach(c => {
    if (typeof c.location?.lat === 'number'){
      const m = L.marker([c.location.lat, c.location.lng]).addTo(mapFullscreen);
      const popupText = `
        <div style="padding:8px">
          <strong>${c.name}</strong><br/>
          ${c.cuisine}<br/>
          ${c.location.city || ''}, ${c.location.country || ''}<br/>
          <small>${c.bio || ''}</small>
        </div>
      `;
      m.bindPopup(popupText);
    }
  });
}

// Original home page map
const map = L.map('map', { zoomControl: true }).setView([20, 0], 2);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
}).addTo(map);

let markers = L.layerGroup().addTo(map);

function renderChefList(chefs){
  const list = document.getElementById('chefList');
  list.innerHTML = '';
  chefs.forEach(c => {
    const el = document.createElement('div');
    el.className = 'chef-card';
    el.innerHTML = `
      <img src="${c.avatar}" alt="${c.name}" />
      <div class="chef-meta">
        <h4>${c.name}</h4>
        <div style="color:var(--muted)">${c.cuisine} • ${c.location.city || ''}, ${c.location.country || ''}</div>
      </div>
    `;
    el.onclick = () => {
      if (typeof c.location?.lat === 'number') map.setView([c.location.lat, c.location.lng], 8);
    };
    list.appendChild(el);
  });
}

function renderFoods(foods){
  const out = document.getElementById('foodsList');
  out.innerHTML = '';
  if (!foods || foods.length === 0) return;
  foods.forEach(f => {
    const el = document.createElement('div');
    el.className = 'food-item';
    el.style.cursor = 'pointer';
    el.innerHTML = `<h4>${f.name}</h4><div style="color:var(--muted)">${f.description || ''}</div>`;
    el.onclick = () => showDetail(f.name, f.description, 'food');
    out.appendChild(el);
  });
}

function renderSessions(sessions){
  const out = document.getElementById('sessionsList');
  out.innerHTML = '';
  if (!sessions || sessions.length === 0) return;
  sessions.forEach(s => {
    const el = document.createElement('div');
    el.className = 'session-item';
    el.style.cursor = 'pointer';
    el.innerHTML = `<h4>${s.title}</h4><div style="color:var(--muted)">${s.description || ''} • ${s.duration || ''}</div>`;
    el.onclick = () => showDetail(s.title, s.description, 'session', s.duration);
    out.appendChild(el);
  });
}

function renderMapMarkers(chefs){
  markers.clearLayers();
  chefs.forEach(c => {
    if (typeof c.location?.lat === 'number'){
      const m = L.marker([c.location.lat, c.location.lng]).addTo(markers);
      m.bindPopup(`<strong>${c.name}</strong><br/>${c.cuisine}<br/>${c.location.city||''}, ${c.location.country||''}`);
    }
  });
}

async function fetchAll(){
  const res = await fetch('/api/chefs');
  const chefs = await res.json();
  renderChefList(chefs);
  renderMapMarkers(chefs);
}

async function search(q){
  const res = await fetch('/api/search?q=' + encodeURIComponent(q));
  const json = await res.json();
  // backend returns { chefs, foods, sessions }
  const chefs = Array.isArray(json) ? json : (json.chefs || []);
  renderChefList(chefs);
  renderMapMarkers(chefs);
  // render foods and sessions when provided
  renderFoods(json.foods || []);
  renderSessions(json.sessions || []);
  // activate feature cards when cuisine results exist
  const expertCard = document.getElementById('expertCard');
  const liveCard = document.getElementById('liveCard');
  const globalCard = document.getElementById('globalCard');
  if ((json.foods && json.foods.length) || (json.sessions && json.sessions.length)){
    expertCard.classList.add('active');
    liveCard.classList.add('active');
    globalCard.classList.add('active');
  } else {
    expertCard.classList.remove('active');
    liveCard.classList.remove('active');
    globalCard.classList.remove('active');
  }
}

document.getElementById('searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = document.getElementById('searchInput').value.trim();
  search(q);
});

// Signup modal logic
const signupModal = document.getElementById('signupModal');
const signInBtn = document.getElementById('signInBtn');
const logoutBtn = document.getElementById('logoutBtn');
const closeModal = document.getElementById('closeModal');
const signupType = document.getElementById('signupType');
const chefFields = document.getElementById('chefFields');

// Load user from localStorage on page load
function loadUser() {
  const user = localStorage.getItem('foodAppUser');
  if (user) {
    const userData = JSON.parse(user);
    document.getElementById('userGreeting').textContent = `Welcome, ${userData.name}!`;
    document.getElementById('signInBtn').classList.add('hidden');
    document.getElementById('logoutBtn').classList.remove('hidden');
    document.getElementById('dashboardBtn').classList.remove('hidden');
    
    // Emit user join to socket
    socket.emit('user-join', userData);
    
    // Load dashboard data
    updateDashboard(userData);
  } else {
    document.getElementById('userGreeting').textContent = '';
    document.getElementById('signInBtn').classList.remove('hidden');
    document.getElementById('logoutBtn').classList.add('hidden');
    document.getElementById('dashboardBtn').classList.add('hidden');
  }
}

function updateDashboard(userData) {
  document.getElementById('profileName').textContent = userData.name;
  document.getElementById('profileType').textContent = `Account Type: ${userData.type === 'chef' ? 'Chef' : 'Food Enthusiast'}`;
  document.getElementById('profileEmail').textContent = `Email: ${userData.email || 'Not provided'}`;
  
  const bookings = JSON.parse(localStorage.getItem('foodAppBookings') || '[]');
  document.getElementById('bookingsCount').textContent = `Bookings: ${bookings.length}`;
  
  const bookingsList = document.getElementById('bookingsList');
  if (bookings.length === 0) {
    bookingsList.innerHTML = '<p style="color:var(--muted)">No bookings yet. <a href="#" onclick="showSection(\'sessions\');return false">Browse sessions</a></p>';
  } else {
    bookingsList.innerHTML = '';
    bookings.forEach(b => {
      const el = document.createElement('div');
      el.className = 'session-item';
      el.innerHTML = `
        <h4>${b.title}</h4>
        <div style="color:var(--muted)">${b.description}</div>
        <div style="color:var(--muted);margin-top:8px;font-size:12px">Booked: ${new Date(b.bookedAt).toLocaleDateString()}</div>
      `;
      bookingsList.appendChild(el);
    });
  }
}

signInBtn.onclick = () => { signupModal.classList.remove('hidden'); };
closeModal.onclick = () => { signupModal.classList.add('hidden'); };

logoutBtn.onclick = () => {
  localStorage.removeItem('foodAppUser');
  localStorage.removeItem('foodAppBookings');
  loadUser();
  showSection('home');
  alert('You have been logged out.');
};

const cancelBtn = document.getElementById('cancelBtn');
cancelBtn.onclick = () => { signupModal.classList.add('hidden'); };

signupType.onchange = () => {
  if (signupType.value === 'chef') chefFields.classList.remove('hidden'); else chefFields.classList.add('hidden');
};

document.getElementById('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const type = document.getElementById('signupType').value;
  const payload = { type, name: document.getElementById('name').value, email: document.getElementById('email').value };
  if (type === 'chef'){
    const lat = parseFloat(document.getElementById('lat').value) || 0;
    const lng = parseFloat(document.getElementById('lng').value) || 0;
    payload.cuisine = document.getElementById('cuisine').value || 'Global';
    payload.city = document.getElementById('city').value || '';
    payload.country = document.getElementById('country').value || '';
    payload.bio = document.getElementById('bio').value || '';
    payload.location = { lat, lng, city: payload.city, country: payload.country };
  }

  const res = await fetch('/api/signup', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify(payload) });
  const json = await res.json();
  if (json.ok){
    alert('Account created — welcome to KAB!');
    // Store user info in localStorage
    localStorage.setItem('foodAppUser', JSON.stringify({ name: payload.name, email: payload.email, type: type }));
    loadUser();
    signupModal.classList.add('hidden');
    // refresh
    fetchAll();
  } else {
    alert('Error: ' + (json.error || JSON.stringify(json)));
  }
});

// Detail modal for foods and sessions
const detailModal = document.getElementById('detailModal');
const closeDetailModal = document.getElementById('closeDetailModal');
const enrollBtn = document.getElementById('enrollBtn');

function showDetail(title, desc, type, duration) {
  document.getElementById('detailTitle').textContent = title;
  document.getElementById('detailDesc').textContent = desc || '';
  const meta = type === 'session' ? `Duration: ${duration || 'TBD'}` : 'Explore this delicious dish';
  document.getElementById('detailMeta').textContent = meta;
  detailModal.classList.remove('hidden');
  enrollBtn.onclick = () => {
    const user = localStorage.getItem('foodAppUser');
    if (!user) {
      alert('Please sign up first to book sessions.');
      detailModal.classList.add('hidden');
      return;
    }
    // Save booking
    const bookings = JSON.parse(localStorage.getItem('foodAppBookings') || '[]');
    bookings.push({
      id: 'booking_' + Date.now(),
      title: title,
      description: desc,
      type: type,
      duration: duration,
      bookedAt: new Date().toISOString()
    });
    localStorage.setItem('foodAppBookings', JSON.stringify(bookings));
    alert(`✅ Successfully booked: ${title}!\n\nYou can view this in your dashboard.`);
    detailModal.classList.add('hidden');
    // Refresh dashboard if viewing it
    const userData = JSON.parse(user);
    updateDashboard(userData);
  };
}

closeDetailModal.onclick = () => { detailModal.classList.add('hidden'); };

// Real-time Socket.io listeners
socket.on('user-count', (count) => {
  document.getElementById('onlineCount').textContent = count;
});

socket.on('new-notification', (notif) => {
  addNotification(notif);
});

socket.on('notifications-sync', (notifications) => {
  notifications.forEach(n => addNotification(n));
});

socket.on('chef-status-update', (data) => {
  const { chefId, status } = data;
  updateChefStatus(chefId, status);
});

socket.on('session-comment-added', (data) => {
  const { sessionId, comment } = data;
  // If the comments modal is open and showing this session's comments, add the new comment
  if (currentSessionId === sessionId) {
    const commentsList = document.getElementById('commentsList');
    const el = document.createElement('div');
    el.className = 'comment-item';
    const time = new Date(comment.timestamp).toLocaleTimeString();
    el.innerHTML = `<strong>${comment.userName}</strong> <span>${time}</span><p>${escapeHtml(comment.text)}</p>`;
    commentsList.appendChild(el);
  }
});

function addNotification(notif) {
  const list = document.getElementById('notificationsList');
  const el = document.createElement('div');
  el.className = 'notification-item';
  const time = new Date(notif.timestamp).toLocaleTimeString();
  el.innerHTML = `<strong>${notif.type === 'chef-online' ? '✅' : '📢'}</strong> ${notif.message} <span style="color:#999;font-size:11px">${time}</span>`;
  list.insertBefore(el, list.firstChild);
  if (list.children.length > 20) list.removeChild(list.lastChild);
  
  // Show panel if hidden
  document.getElementById('notificationsPanel').classList.remove('hidden');
}

function updateChefStatus(chefId, status) {
  const chefCards = document.querySelectorAll('.chef-card');
  chefCards.forEach(card => {
    if (card.dataset.chefId === chefId) {
      if (status === 'online') {
        const indicator = card.querySelector('.chef-status-indicator');
        if (indicator) indicator.textContent = '🟢 Online';
      }
    }
  });
}

// Session Comments Functions
let currentSessionId = null;

function showSessionComments(sessionId, sessionTitle) {
  currentSessionId = sessionId;
  document.getElementById('sessionCommentsTitle').textContent = `Comments: ${sessionTitle}`;
  document.getElementById('commentInput').value = '';
  
  const commentsList = document.getElementById('commentsList');
  commentsList.innerHTML = '<p style="color:var(--muted);text-align:center">Loading comments...</p>';
  
  // Request comments from server
  socket.emit('get-comments', { sessionId }, (comments) => {
    commentsList.innerHTML = '';
    if (comments && comments.length) {
      comments.forEach(c => {
        const el = document.createElement('div');
        el.className = 'comment-item';
        const time = new Date(c.timestamp).toLocaleTimeString();
        el.innerHTML = `<strong>${c.userName}</strong> <span>${time}</span><p>${escapeHtml(c.text)}</p>`;
        commentsList.appendChild(el);
      });
    } else {
      commentsList.innerHTML = '<p style="color:var(--muted);text-align:center">No comments yet. Be the first!</p>';
    }
  });
  
  document.getElementById('sessionCommentsModal').classList.remove('hidden');
  document.getElementById('commentInput').focus();
}

function closeSessionComments() {
  document.getElementById('sessionCommentsModal').classList.add('hidden');
  currentSessionId = null;
}

function submitSessionComment() {
  const text = document.getElementById('commentInput').value.trim();
  if (!text) return;
  
  const user = localStorage.getItem('foodAppUser');
  if (!user) {
    alert('Please sign in first to comment');
    return;
  }
  
  const userData = JSON.parse(user);
  socket.emit('session-comment', {
    sessionId: currentSessionId,
    text: text,
    userName: userData.name
  });
  
  document.getElementById('commentInput').value = '';
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// init
loadUser();
fetchAll();
