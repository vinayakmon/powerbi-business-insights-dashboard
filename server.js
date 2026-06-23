const express = require("express");
const session = require("express-session");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data", "reloop");
const DB_FILE = path.join(DATA_DIR, "db.json");
const UPLOAD_DIR = path.join(__dirname, "public", "uploads");

const avatarSeeds = ["maya", "zara", "arjun", "nina", "kabir", "isha", "dev", "tara"];
const asset = (file) => `/assets/${file}`;

const starterDb = {
  users: [
    {
      id: "u_maya",
      name: "Maya Rao",
      email: "maya@campus.edu",
      passwordHash: bcrypt.hashSync("password123", 10),
      avatar: asset("avatar-maya.svg"),
      ecoPoints: 870,
      purchasedItems: ["i_calc"]
    },
    {
      id: "u_arjun",
      name: "Arjun Mehta",
      email: "arjun@campus.edu",
      passwordHash: bcrypt.hashSync("password123", 10),
      avatar: asset("avatar-arjun.svg"),
      ecoPoints: 760,
      purchasedItems: []
    },
    {
      id: "u_nina",
      name: "Nina Das",
      email: "nina@campus.edu",
      passwordHash: bcrypt.hashSync("password123", 10),
      avatar: asset("avatar-nina.svg"),
      ecoPoints: 690,
      purchasedItems: ["i_desk"]
    },
    {
      id: "u_kabir",
      name: "Kabir Singh",
      email: "kabir@campus.edu",
      passwordHash: bcrypt.hashSync("password123", 10),
      avatar: asset("avatar-kabir.svg"),
      ecoPoints: 520,
      purchasedItems: []
    }
  ],
  items: [
    {
      id: "i_books",
      title: "Engineering Mechanics Book Set",
      description: "Clean first-year reference set with notes tucked in. Great for exam season.",
      category: "Books",
      price: "₹450",
      condition: "Like new",
      image: asset("item-books.svg"),
      sellerId: "u_maya",
      status: "available",
      createdAt: "2026-05-21T10:10:00.000Z"
    },
    {
      id: "i_cycle",
      title: "Campus Cruiser Cycle",
      description: "Recently serviced single-speed cycle with basket and lock.",
      category: "Cycles",
      price: "Exchange",
      condition: "Good",
      image: asset("item-cycle.svg"),
      sellerId: "u_arjun",
      status: "available",
      createdAt: "2026-05-24T11:00:00.000Z"
    },
    {
      id: "i_lamp",
      title: "Hostel Study Lamp",
      description: "Warm light lamp with three modes. Perfect for late-night lab reports.",
      category: "Hostel",
      price: "Free",
      condition: "Gently used",
      image: asset("item-lamp.svg"),
      sellerId: "u_nina",
      status: "available",
      createdAt: "2026-05-30T18:45:00.000Z"
    },
    {
      id: "i_headphones",
      title: "Noise-Canceling Headphones",
      description: "Comfortable over-ear headphones, includes case and charging cable.",
      category: "Electronics",
      price: "₹1,200",
      condition: "Excellent",
      image: asset("item-headphones.svg"),
      sellerId: "u_kabir",
      status: "available",
      createdAt: "2026-06-02T09:20:00.000Z"
    },
    {
      id: "i_calc",
      title: "Scientific Calculator",
      description: "Reliable calculator approved for most department exams.",
      category: "Electronics",
      price: "₹300",
      condition: "Good",
      image: asset("item-calculator.svg"),
      sellerId: "u_arjun",
      buyerId: "u_maya",
      status: "sold",
      createdAt: "2026-05-18T08:05:00.000Z"
    },
    {
      id: "i_desk",
      title: "Foldable Bed Desk",
      description: "Compact desk for hostel rooms, works well for laptop study sessions.",
      category: "Hostel",
      price: "₹250",
      condition: "Fair",
      image: asset("item-desk.svg"),
      sellerId: "u_kabir",
      buyerId: "u_nina",
      status: "sold",
      createdAt: "2026-05-14T16:00:00.000Z"
    }
  ],
  requests: [
    {
      id: "r_1",
      itemId: "i_cycle",
      buyerId: "u_nina",
      sellerId: "u_arjun",
      message: "Can I swap it for a mini induction kettle?",
      createdAt: "2026-06-12T13:00:00.000Z"
    }
  ],
  notifications: [
    {
      id: "n_1",
      userId: "u_arjun",
      text: "Nina requested your Campus Cruiser Cycle.",
      createdAt: "2026-06-12T13:00:00.000Z",
      read: false
    }
  ]
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase() || ".png";
      cb(null, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`);
    }
  }),
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) return cb(new Error("Only image uploads are allowed."));
    cb(null, true);
  },
  limits: { fileSize: 3 * 1024 * 1024 }
});

async function ensureData() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  try {
    await fs.access(DB_FILE);
  } catch {
    await writeDb(starterDb);
  }
}

async function readDb() {
  await ensureData();
  return JSON.parse(await fs.readFile(DB_FILE, "utf8"));
}

async function writeDb(db) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2));
}

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: "Please log in first." });
  next();
}

function enrichItem(item, users) {
  const seller = users.find((user) => user.id === item.sellerId);
  const buyer = users.find((user) => user.id === item.buyerId);
  return {
    ...item,
    seller: publicUser(seller),
    buyer: publicUser(buyer)
  };
}

function fallbackAvatar(index) {
  return asset(`avatar-${avatarSeeds[index % avatarSeeds.length]}.svg`);
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || "reloop-local-demo-secret",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 8 }
  })
);
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, name: "ReLoop" });
});

app.get("/api/bootstrap", async (_req, res) => {
  const db = await readDb();
  const items = db.items.map((item) => enrichItem(item, db.users));
  const leaderboard = db.users
    .map(publicUser)
    .sort((a, b) => b.ecoPoints - a.ecoPoints)
    .slice(0, 6);
  res.json({ items, leaderboard, users: db.users.map(publicUser) });
});

app.get("/api/me", async (req, res) => {
  const db = await readDb();
  const user = db.users.find((entry) => entry.id === req.session.userId);
  if (!user) return res.json({ user: null });
  const listedItems = db.items.filter((item) => item.sellerId === user.id).map((item) => enrichItem(item, db.users));
  const purchasedItems = db.items.filter((item) => item.buyerId === user.id).map((item) => enrichItem(item, db.users));
  const notifications = db.notifications
    .filter((note) => note.userId === user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ user: publicUser(user), listedItems, purchasedItems, notifications });
});

app.post("/api/signup", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: "Name, email, and password are required." });

  const db = await readDb();
  const normalizedEmail = String(email).toLowerCase().trim();
  if (db.users.some((user) => user.email === normalizedEmail)) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }

  const user = {
    id: `u_${crypto.randomBytes(6).toString("hex")}`,
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash: await bcrypt.hash(password, 10),
    avatar: fallbackAvatar(db.users.length),
    ecoPoints: 120,
    purchasedItems: []
  };

  db.users.push(user);
  await writeDb(db);
  req.session.userId = user.id;
  res.status(201).json({ user: publicUser(user) });
});

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  const db = await readDb();
  const user = db.users.find((entry) => entry.email === String(email || "").toLowerCase().trim());
  if (!user || !(await bcrypt.compare(password || "", user.passwordHash))) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.post("/api/items", requireAuth, upload.single("image"), async (req, res) => {
  const db = await readDb();
  const user = db.users.find((entry) => entry.id === req.session.userId);
  const { title, description, category, price, condition, exchangeOnly } = req.body;
  if (!title || !description || !category || !condition) {
    return res.status(400).json({ error: "Please fill in title, description, category, and condition." });
  }

  const item = {
    id: `i_${crypto.randomBytes(6).toString("hex")}`,
    title: String(title).trim(),
    description: String(description).trim(),
    category: String(category).trim(),
    price: exchangeOnly === "on" ? "Exchange" : String(price || "Free").trim(),
    condition: String(condition).trim(),
    image: req.file ? `/uploads/${req.file.filename}` : asset("item-generic.svg"),
    sellerId: user.id,
    status: "available",
    createdAt: new Date().toISOString()
  };

  db.items.unshift(item);
  user.ecoPoints += 80;
  db.notifications.unshift({
    id: `n_${crypto.randomBytes(5).toString("hex")}`,
    userId: user.id,
    text: `You earned 80 eco-points for listing ${item.title}.`,
    createdAt: new Date().toISOString(),
    read: false
  });
  await writeDb(db);
  res.status(201).json({ item: enrichItem(item, db.users), user: publicUser(user) });
});

app.post("/api/items/:id/request", requireAuth, async (req, res) => {
  const db = await readDb();
  const item = db.items.find((entry) => entry.id === req.params.id);
  if (!item) return res.status(404).json({ error: "Item not found." });
  if (item.sellerId === req.session.userId) return res.status(400).json({ error: "This is already your listing." });
  if (item.status !== "available") return res.status(400).json({ error: "This item is no longer available." });

  const buyer = db.users.find((user) => user.id === req.session.userId);
  const request = {
    id: `r_${crypto.randomBytes(6).toString("hex")}`,
    itemId: item.id,
    buyerId: buyer.id,
    sellerId: item.sellerId,
    message: req.body.message || `${buyer.name} is interested in ${item.title}.`,
    createdAt: new Date().toISOString()
  };
  db.requests.unshift(request);
  db.notifications.unshift({
    id: `n_${crypto.randomBytes(5).toString("hex")}`,
    userId: item.sellerId,
    text: `${buyer.name} requested ${item.title}.`,
    createdAt: new Date().toISOString(),
    read: false
  });
  buyer.ecoPoints += 30;
  await writeDb(db);
  res.status(201).json({ request, buyer: publicUser(buyer) });
});

app.post("/api/items/:id/complete", requireAuth, async (req, res) => {
  const db = await readDb();
  const item = db.items.find((entry) => entry.id === req.params.id);
  if (!item) return res.status(404).json({ error: "Item not found." });
  if (item.sellerId !== req.session.userId) return res.status(403).json({ error: "Only the seller can mark this sold." });
  if (item.status === "sold") return res.status(400).json({ error: "This item is already sold." });

  const buyer = db.users.find((user) => user.id === req.body.buyerId) || db.users.find((user) => user.id !== item.sellerId);
  const seller = db.users.find((user) => user.id === item.sellerId);
  item.status = "sold";
  item.buyerId = buyer.id;
  seller.ecoPoints += 140;
  buyer.ecoPoints += 100;
  buyer.purchasedItems = Array.from(new Set([...(buyer.purchasedItems || []), item.id]));
  db.notifications.unshift({
    id: `n_${crypto.randomBytes(5).toString("hex")}`,
    userId: buyer.id,
    text: `You reused ${item.title} and earned 100 eco-points.`,
    createdAt: new Date().toISOString(),
    read: false
  });
  await writeDb(db);
  res.json({ item: enrichItem(item, db.users), seller: publicUser(seller), buyer: publicUser(buyer) });
});

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

ensureData().then(() => {
  app.listen(PORT, () => {
    console.log(`ReLoop is running at http://localhost:${PORT}`);
  });
});
