const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Use DB helpers for persistence
const db = require('./db');

let chefs = db.getAllChefs();
let activeUsers = new Map(); // userId -> user info with timestamp
let liveNotifications = []; // Recent notifications for all users
let sessionComments = new Map(); // sessionId -> array of comments

// Track online chefs
const onlineChefs = new Map();

// Return all chefs (optionally filter by cuisine query)
app.get('/api/chefs', (req, res) => {
  const all = db.getAllChefs();
  res.json(all);
});

// Simple search by cuisine (case-insensitive, substring)
app.get('/api/search', (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim();
  // simple cuisine -> foods/sessions mapping
  const cuisineData = {
    chinese: {
      foods: [
        { name: 'Kung Pao Chicken', description: 'Spicy stir-fry with peanuts and chilis.' },
        { name: 'Xiao Long Bao', description: 'Steamed soup dumplings from Shanghai.' },
        { name: 'Mapo Tofu', description: 'Sichuan tofu in spicy bean paste.' },
        { name: 'Fried Rice', description: 'Egg fried rice with vegetables and meat.' },
        { name: 'Spring Rolls', description: 'Crispy appetizers with pork and shrimp filling.' }
      ],
      sessions: [
        { title: 'Szechuan Pepper & Spice', description: 'Master spicy flavor balance.', duration: '60 mins' },
        { title: 'Handmade Dumplings', description: 'Learn folding and filling techniques.', duration: '75 mins' },
        { title: 'Wok Mastery', description: 'Essential techniques for perfect stir-fries.', duration: '90 mins' }
      ]
    },
    mexican: {
      foods: [
        { name: 'Tacos al Pastor', description: 'Marinated pork with pineapple.' },
        { name: 'Mole Poblano', description: 'Complex sauce with chocolate and chiles.' },
        { name: 'Chiles Rellenos', description: 'Stuffed poblano peppers in egg batter.' },
        { name: 'Guacamole & Salsa', description: 'Fresh avocado dip and tomato sauce.' },
        { name: 'Enchiladas Verdes', description: 'Rolled tortillas in green sauce.' }
      ],
      sessions: [
        { title: 'Street Tacos Workshop', description: 'Assemble perfect tacos.', duration: '50 mins' },
        { title: 'Authentic Salsas', description: 'Traditional salsa and guacamole prep.', duration: '45 mins' },
        { title: 'Mexican Fiesta', description: 'Complete menu for entertaining.', duration: '120 mins' }
      ]
    },
    italian: {
      foods: [
        { name: 'Handmade Pasta', description: 'Tagliatelle and ravioli techniques.' },
        { name: 'Ragu alla Bolognese', description: 'Slow-simmered meat sauce.' },
        { name: 'Risotto Milanese', description: 'Creamy saffron-infused rice.' },
        { name: 'Osso Buco', description: 'Braised veal shanks in white wine.' },
        { name: 'Tiramisu', description: 'Layered mascarpone and espresso dessert.' }
      ],
      sessions: [
        { title: 'Pasta from Scratch', description: 'Knead, roll and cut fresh pasta.', duration: '90 mins' },
        { title: 'Northern Italian Classics', description: 'Authentic Lombard cuisine.', duration: '100 mins' },
        { title: 'Italian Desserts', description: 'Prepare traditional sweets.', duration: '75 mins' }
      ]
    },
    indian: {
      foods: [
        { name: 'Butter Chicken', description: 'Creamy tomato-based curry.' },
        { name: 'Naan & Roti', description: 'Flatbreads from the tandoor and skillet.' },
        { name: 'Tikka Masala', description: 'Marinated meat in spiced cream sauce.' },
        { name: 'Samosas', description: 'Crispy triangular pastries with spiced filling.' },
        { name: 'Biryani', description: 'Fragrant rice dish with meat and spices.' }
      ],
      sessions: [
        { title: 'Regional Curries', description: 'Explore spices across India.', duration: '75 mins' },
        { title: 'Tandoori Techniques', description: 'Clay oven cooking mastery.', duration: '80 mins' },
        { title: 'Street Food Classics', description: 'Popular Indian street dishes.', duration: '70 mins' }
      ]
    },
    thai: {
      foods: [
        { name: 'Green Curry', description: 'Aromatic green paste curry with coconut milk.' },
        { name: 'Pad Thai', description: 'Stir-fried noodles with tamarind and peanuts.' },
        { name: 'Tom Yum Soup', description: 'Hot and sour soup with lemongrass and chilies.' },
        { name: 'Satay', description: 'Grilled meat skewers with peanut sauce.' },
        { name: 'Mango Sticky Rice', description: 'Sweet mango with glutinous rice dessert.' }
      ],
      sessions: [
        { title: 'Thai Curries Masterclass', description: 'Learn red, green, and yellow curries.', duration: '90 mins' },
        { title: 'Pad Thai Perfection', description: 'Master the iconic street noodle dish.', duration: '60 mins' },
        { title: 'Thai Soups & Broths', description: 'Authentic tom yum and tom kha recipes.', duration: '75 mins' }
      ]
    },
    japanese: {
      foods: [
        { name: 'Sushi Rolls', description: 'Fresh fish and vegetables in seasoned rice.' },
        { name: 'Ramen', description: 'Noodle soup with rich broth and toppings.' },
        { name: 'Tempura', description: 'Light battered and fried vegetables and seafood.' },
        { name: 'Tonkatsu', description: 'Breaded and fried pork cutlet.' },
        { name: 'Miso Soup', description: 'Traditional fermented soybean broth.' }
      ],
      sessions: [
        { title: 'Sushi & Sashimi Workshop', description: 'Roll, cut, and present like a pro.', duration: '100 mins' },
        { title: 'Ramen Broth Basics', description: 'Create deep, complex flavors.', duration: '120 mins' },
        { title: 'Japanese Fundamentals', description: 'Essential techniques and traditions.', duration: '90 mins' }
      ]
    },
    korean: {
      foods: [
        { name: 'Bibimbap', description: 'Mixed rice with vegetables, egg, and meat.' },
        { name: 'Korean BBQ', description: 'Grilled marinated meats at the table.' },
        { name: 'Kimchi', description: 'Fermented spicy cabbage side dish.' },
        { name: 'Bulgogi', description: 'Sweet marinated beef strips.' },
        { name: 'Japchae', description: 'Stir-fried glass noodles with vegetables.' }
      ],
      sessions: [
        { title: 'Korean BBQ Experience', description: 'Grill and season like a local.', duration: '85 mins' },
        { title: 'Kimchi Fermentation', description: 'Make authentic spicy kimchi.', duration: '50 mins' },
        { title: 'Korean Comfort Food', description: 'Popular everyday Korean dishes.', duration: '95 mins' }
      ]
    },
    vietnamese: {
      foods: [
        { name: 'Pho', description: 'Fragrant beef or chicken noodle soup.' },
        { name: 'Banh Mi', description: 'Vietnamese sandwich with pâté and pickles.' },
        { name: 'Spring Rolls', description: 'Fresh and crispy rolls with various fillings.' },
        { name: 'Cao Lau', description: 'Hoi An noodles with pork and greens.' },
        { name: 'Egg Coffee', description: 'Unique creamy coffee from Hanoi.' }
      ],
      sessions: [
        { title: 'Pho Broth Mastery', description: 'Build the perfect aromatic broth.', duration: '110 mins' },
        { title: 'Vietnamese Street Food', description: 'Popular quick bites and snacks.', duration: '70 mins' },
        { title: 'Regional Vietnamese', description: 'North, Central, and South specialties.', duration: '100 mins' }
      ]
    },
    spanish: {
      foods: [
        { name: 'Paella', description: 'Saffron rice with seafood and chorizo.' },
        { name: 'Gazpacho', description: 'Cold tomato soup from Andalusia.' },
        { name: 'Tapas', description: 'Small plates of cured meats and cheese.' },
        { name: 'Empanadas', description: 'Stuffed pastries with meat or seafood.' },
        { name: 'Churros', description: 'Fried dough pastries with chocolate sauce.' }
      ],
      sessions: [
        { title: 'Paella Traditions', description: 'Cook this iconic Spanish dish.', duration: '100 mins' },
        { title: 'Tapas Night Prep', description: 'Prepare multiple small plates.', duration: '80 mins' },
        { title: 'Spanish Flavors', description: 'Essential ingredients and techniques.', duration: '90 mins' }
      ]
    },
    greek: {
      foods: [
        { name: 'Moussaka', description: 'Layered eggplant and meat with béchamel.' },
        { name: 'Greek Salad', description: 'Feta cheese, olives, and fresh vegetables.' },
        { name: 'Souvlaki', description: 'Grilled meat skewers with pita bread.' },
        { name: 'Saganaki', description: 'Fried cheese that squeaks when cooked.' },
        { name: 'Baklava', description: 'Phyllo pastry with honey and nuts.' }
      ],
      sessions: [
        { title: 'Mediterranean Classics', description: 'Traditional Greek fare.', duration: '95 mins' },
        { title: 'Feta & Phyllo', description: 'Work with iconic Greek ingredients.', duration: '75 mins' },
        { title: 'Greek Islands Menu', description: 'Island-inspired specialties.', duration: '100 mins' }
      ]
    },
    lebanese: {
      foods: [
        { name: 'Hummus', description: 'Creamy chickpea and tahini dip.' },
        { name: 'Fattoush', description: 'Salad with sumac and crispy pita.' },
        { name: 'Kibbeh', description: 'Spiced bulgur and meat meatballs.' },
        { name: 'Shawarma', description: 'Marinated and spit-roasted meat.' },
        { name: 'Tabbouleh', description: 'Fresh parsley salad with bulgur wheat.' }
      ],
      sessions: [
        { title: 'Mezze Feast', description: 'Prepare a spread of small dishes.', duration: '110 mins' },
        { title: 'Levantine Flavors', description: 'Essential Middle Eastern herbs and spices.', duration: '80 mins' },
        { title: 'Grilling Traditions', description: 'Shawarma and kebab techniques.', duration: '90 mins' }
      ]
    },
    french: {
      foods: [
        { name: 'Coq au Vin', description: 'Chicken braised in red wine.' },
        { name: 'Bouillabaisse', description: 'Provençal fish stew.' },
        { name: 'Beef Bourguignon', description: 'Tender beef in burgundy sauce.' },
        { name: 'Croissants', description: 'Buttery layered pastries.' },
        { name: 'Crème Brûlée', description: 'Caramelized custard dessert.' }
      ],
      sessions: [
        { title: 'Classic French Techniques', description: 'Foundation of French cooking.', duration: '120 mins' },
        { title: 'French Pastries', description: 'Learn croissants and tarts.', duration: '150 mins' },
        { title: 'Wine Pairings', description: 'Match wines with French dishes.', duration: '90 mins' }
      ]
    },
    portuguese: {
      foods: [
        { name: 'Bacalau à Brás', description: 'Shredded salted cod with crispy fries.' },
        { name: 'Pastéis de Nata', description: 'Creamy custard tarts.' },
        { name: 'Caldo Verde', description: 'Green kale and potato soup.' },
        { name: 'Sardines', description: 'Grilled fresh sardines.' },
        { name: 'Arroz de Marisco', description: 'Seafood and rice casserole.' }
      ],
      sessions: [
        { title: 'Portuguese Seafood', description: 'Fish and shellfish techniques.', duration: '95 mins' },
        { title: 'Pastry Mastery', description: 'Iconic Portuguese pastries.', duration: '80 mins' },
        { title: 'Lisbon Street Food', description: 'Casual Portuguese favorites.', duration: '75 mins' }
      ]
    }
  };

  if (!q) return res.json({ chefs: db.getAllChefs(), foods: [], sessions: [] });

  const matchedChefs = db.searchChefs(q);
  // decide foods/sessions based on known cuisine keys
  const matchedCuisineKey = Object.keys(cuisineData).find(k => q.includes(k));
  const extras = matchedCuisineKey ? cuisineData[matchedCuisineKey] : { foods: [], sessions: [] };
  // merge DB sessions for this cuisine (if any)
  const dbSessions = matchedCuisineKey ? db.getSessionsByCuisine(matchedCuisineKey) : [];
  const sessions = (extras.sessions || []).concat(dbSessions || []);

  res.json({ chefs: matchedChefs, foods: extras.foods, sessions });
});

// Signup endpoint for both enthusiasts and chefs
// For chefs, we accept a location and add to in-memory chefs array and broadcast via socket.io
app.post('/api/signup', (req, res) => {
  const body = req.body || {};
  const { type } = body; // 'enthusiast' | 'chef'
  if (!type) return res.status(400).json({ error: 'type is required (chef or enthusiast)' });

  if (type === 'chef') {
    const id = 'chef_' + Date.now();
    const newChef = {
      id,
      name: body.name || 'Anonymous Chef',
      cuisine: body.cuisine || 'Global',
      bio: body.bio || '',
      avatar: body.avatar || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(body.name || 'Chef'),
      location: body.location || { lat: 0, lng: 0, city: body.city || 'Unknown', country: body.country || 'Unknown' }
    };
    const saved = db.addChef(newChef);
    io.emit('new-chef', saved);
    return res.json({ ok: true, chef: saved });
  }

  // enthusiast signup is accepted but not stored server-side in this prototype
  if (type === 'enthusiast') {
    return res.json({ ok: true, message: 'Enthusiast signed up (demo)'});
  }

  return res.status(400).json({ error: 'invalid type' });
});

// Socket.io connection
io.on('connection', (socket) => {
  console.log('socket connected', socket.id);
  
  // User joins - track them
  socket.on('user-join', (userData) => {
    activeUsers.set(socket.id, {
      ...userData,
      socketId: socket.id,
      joinedAt: Date.now()
    });
    const onlineCount = activeUsers.size;
    io.emit('user-count', onlineCount);
    
    // Send current notifications to new user
    socket.emit('notifications-sync', liveNotifications.slice(-10));
    
    console.log(`User joined: ${userData.name} (online: ${onlineCount})`);
  });
  
  // Chef goes online
  socket.on('chef-online', (chefId) => {
    onlineChefs.set(chefId, { socketId: socket.id, onlineAt: Date.now() });
    io.emit('chef-status-update', { chefId, status: 'online' });
    
    const notif = {
      id: 'notif_' + Date.now(),
      type: 'chef-online',
      message: `Chef is now available`,
      timestamp: Date.now()
    };
    liveNotifications.push(notif);
    if (liveNotifications.length > 50) liveNotifications.shift();
    io.emit('new-notification', notif);
  });
  
  // Chef goes offline
  socket.on('disconnect', () => {
    activeUsers.delete(socket.id);
    onlineChefs.forEach((v, k) => {
      if (v.socketId === socket.id) {
        onlineChefs.delete(k);
        io.emit('chef-status-update', { chefId: k, status: 'offline' });
      }
    });
    const onlineCount = activeUsers.size;
    io.emit('user-count', onlineCount);
    console.log('socket disconnected', socket.id, `(online: ${onlineCount})`);
  });
  
  // Session comment
  socket.on('session-comment', (data) => {
    const { sessionId, comment, userName } = data;
    if (!sessionComments.has(sessionId)) {
      sessionComments.set(sessionId, []);
    }
    const c = {
      id: 'cmt_' + Date.now(),
      userName,
      text: comment,
      timestamp: Date.now()
    };
    sessionComments.get(sessionId).push(c);
    io.emit('session-comment-added', { sessionId, comment: c });
  });
  
  // Get session comments
  socket.on('get-comments', (data, callback) => {
    const sessionId = data.sessionId;
    const comments = sessionComments.get(sessionId) || [];
    if (callback) callback(comments);
  });
  
  // get-chefs
  socket.on('get-chefs', () => {
    socket.emit('chefs', db.getAllChefs());
  });
});

// API: Get online chefs
app.get('/api/online-chefs', (req, res) => {
  const onlineChefIds = Array.from(onlineChefs.keys());
  res.json({ onlineChefIds, count: onlineChefIds.length });
});

// API: Get live stats
app.get('/api/live-stats', (req, res) => {
  res.json({
    onlineUsers: activeUsers.size,
    onlineChefs: onlineChefs.size,
    totalNotifications: liveNotifications.length
  });
});

// Additional endpoints: chef profile and sessions
app.get('/api/chef/:id', (req, res) => {
  const id = req.params.id;
  const chef = db.getChefById(id);
  if (!chef) return res.status(404).json({ error: 'not found' });
  // fetch sessions for this chef
  const sessions = db.getAllSessions().filter(s => s.chef_id === id);
  res.json({ chef, sessions });
});

app.get('/api/sessions', (req, res) => {
  res.json(db.getAllSessions());
});

app.post('/api/session', (req, res) => {
  const body = req.body || {};
  if (!body.title || !body.cuisine) return res.status(400).json({ error: 'title and cuisine required' });
  const s = {
    id: 'sess_' + Date.now(),
    title: body.title,
    description: body.description || '',
    cuisine: body.cuisine,
    duration: body.duration || '',
    chef_id: body.chef_id || null
  };
  db.addSession(s);
  io.emit('new-session', s);
  res.json({ ok: true, session: s });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`FoodApp prototype server running on http://localhost:${PORT}`);
});
