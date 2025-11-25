
const path = require('path');
const fs = require('fs');

// Simple JSON-backed persistence to avoid native build dependencies on Windows.
// Data file: server/data/db.json
const DB_FILE = path.join(__dirname, 'data', 'db.json');
const SEED_FILE = path.join(__dirname, 'data', 'chefs.json');

function read() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      // seed from chefs.json
      let seed = [];
      try { seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')); } catch (e) { seed = []; }
      const init = { chefs: seed.map(c => ({
        id: c.id,
        name: c.name,
        cuisine: c.cuisine,
        bio: c.bio || '',
        avatar: c.avatar || '',
        location: { lat: c.location?.lat || 0, lng: c.location?.lng || 0, city: c.location?.city || '', country: c.location?.country || '' }
      })), sessions: [] };
      fs.writeFileSync(DB_FILE, JSON.stringify(init, null, 2), 'utf8');
      return init;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw || '{}');
  } catch (e) {
    console.error('Failed to read DB file:', e.message);
    return { chefs: [], sessions: [] };
  }
}

function write(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }

const helpers = {
  getAllChefs() {
    const db = read(); return db.chefs || [];
  },
  getChefById(idv) {
    const db = read(); return (db.chefs || []).find(c => c.id === idv) || null;
  },
  searchChefs(q) {
    const db = read();
    const qq = (q || '').toLowerCase();
    return (db.chefs || []).filter(c => (c.cuisine||'').toLowerCase().includes(qq) || (c.name||'').toLowerCase().includes(qq));
  },
  addChef(chef) {
    const db = read();
    const c = {
      id: chef.id || 'chef_' + id(),
      name: chef.name || 'Anonymous Chef',
      cuisine: chef.cuisine || 'Global',
      bio: chef.bio || '',
      avatar: chef.avatar || '',
      location: chef.location || { lat: 0, lng: 0, city: chef.city || '', country: chef.country || '' }
    };
    db.chefs = db.chefs || [];
    db.chefs.push(c);
    write(db);
    return c;
  },
  getSessionsByCuisine(cuisine) {
    const db = read();
    return (db.sessions || []).filter(s => (s.cuisine||'').toLowerCase() === (cuisine||'').toLowerCase());
  },
  getAllSessions() { const db = read(); return db.sessions || []; },
  addSession(s) {
    const db = read();
    const sess = { id: s.id || 'sess_' + id(), title: s.title, description: s.description || '', cuisine: s.cuisine || '', duration: s.duration || '', chef_id: s.chef_id || null };
    db.sessions = db.sessions || [];
    db.sessions.push(sess);
    write(db);
    return sess;
  }
};

module.exports = helpers;
