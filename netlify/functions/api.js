const express = require('express');
const path = require('path');
const serverless = require('serverless-http');
const { Server } = require('socket.io');
const fs = require('fs');

const app = express();
const db = require('../server/db');

app.use(express.json());
app.use(express.static(path.join(__dirname, '../../public')));

// Use DB helpers for persistence
let chefs = db.getAllChefs();
let activeUsers = new Map();
let liveNotifications = [];
let sessionComments = new Map();
const onlineChefs = new Map();

// Return all chefs
app.get('/api/chefs', (req, res) => {
  const all = db.getAllChefs();
  res.json(all);
});

// Simple search by cuisine
app.get('/api/search', (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim();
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
  const matchedCuisineKey = Object.keys(cuisineData).find(k => q.includes(k));
  const extras = matchedCuisineKey ? cuisineData[matchedCuisineKey] : { foods: [], sessions: [] };
  const dbSessions = matchedCuisineKey ? db.getSessionsByCuisine(matchedCuisineKey) : [];
  const sessions = (extras.sessions || []).concat(dbSessions || []);

  res.json({ chefs: matchedChefs, foods: extras.foods, sessions });
});

// Signup endpoint
app.post('/api/signup', (req, res) => {
  const body = req.body || {};
  const { type } = body;
  if (!type) return res.status(400).json({ error: 'type is required (chef or enthusiast)' });

  if (type === 'chef') {
    const id = 'chef_' + Date.now();
    const newChef = {
      id,
      name: body.name,
      cuisine: body.cuisine,
      bio: body.bio,
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + encodeURIComponent(body.name),
      location: {
        lat: body.lat || 0,
        lng: body.lng || 0,
        city: body.city || '',
        country: body.country || ''
      }
    };
    db.addChef(newChef);
    res.json({ success: true, chef: newChef });
  } else {
    res.json({ success: true, user: { type: 'enthusiast', name: body.name, email: body.email } });
  }
});

// Serve static files
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/index.html'));
});

exports.handler = serverless(app);
