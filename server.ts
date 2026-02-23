import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("domary_market.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS listings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    link TEXT NOT NULL,
    price TEXT,
    price_cents INTEGER DEFAULT 0,
    category_id INTEGER,
    author TEXT,
    tags TEXT,
    FOREIGN KEY(category_id) REFERENCES categories(id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    listing_id INTEGER,
    stripe_session_id TEXT UNIQUE,
    status TEXT DEFAULT 'pending',
    amount_total INTEGER,
    customer_email TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(listing_id) REFERENCES listings(id)
  );
`);

// Seed Data
const seed = () => {
  const catCount = db.prepare("SELECT count(*) as count FROM categories").get().count;
  if (catCount === 0) {
    const insertCat = db.prepare("INSERT INTO categories (name) VALUES (?)");
    const insertListing = db.prepare("INSERT INTO listings (title, description, link, price, price_cents, category_id, author, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");

    const categories = ["Websites", "Mobile Apps", "SaaS", "Freelance Services", "UI/UX Design", "API/Backend"];
    categories.forEach(name => {
      const catId = insertCat.run(name).lastInsertRowid;

      if (name === "Websites") {
        insertListing.run("Modern Portfolio Template", "A sleek, responsive portfolio for developers built with React and Tailwind.", "https://example.com/portfolio", "$29", 2900, catId, "AlexDev", "react,tailwind,portfolio");
        insertListing.run("E-commerce Dashboard", "Full-featured admin panel for managing online stores.", "https://example.com/admin", "$49", 4900, catId, "ShopifyExpert", "ecommerce,dashboard,admin");
      } else if (name === "Freelance Services") {
        insertListing.run("Full-Stack Web Development", "I will build your custom web application from scratch using the MERN stack.", "https://freelancer.com/profile", "$50/hr", 5000, catId, "SarahCode", "mern,fullstack,web");
        insertListing.run("SEO Optimization Audit", "Get a detailed report on how to improve your site's search engine ranking.", "https://seo-audit.com", "$99", 9900, catId, "RankMaster", "seo,audit,marketing");
      } else if (name === "Mobile Apps") {
        insertListing.run("Fitness Tracker Pro", "iOS and Android fitness app with real-time tracking and social features.", "https://appstore.com/fitness", "$199", 19900, catId, "FitTech", "fitness,mobile,ios,android");
      }
    });
  }
};
seed();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/categories", (req, res) => {
    const cats = db.prepare("SELECT * FROM categories").all();
    res.json(cats);
  });

  app.get("/api/listings/:catId", (req, res) => {
    const listings = db.prepare("SELECT * FROM listings WHERE category_id = ?").all(req.params.catId);
    res.json(listings);
  });

  app.get("/api/search", (req, res) => {
    const query = req.query.q;
    const results = db.prepare(`
      SELECT l.*, c.name as category_name 
      FROM listings l
      JOIN categories c ON l.category_id = c.id
      WHERE l.title LIKE ? OR l.description LIKE ? OR c.name LIKE ? OR l.tags LIKE ?
    `).all(`%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`);
    res.json(results);
  });

  app.post("/api/listings", (req, res) => {
    const { title, description, link, price, category_id, author, tags } = req.body;
    // Simple price parsing for cents
    const priceCents = parseInt(price.replace(/[^0-9]/g, '')) * 100 || 0;
    try {
      const info = db.prepare("INSERT INTO listings (title, description, link, price, price_cents, category_id, author, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run(title, description, link, price, priceCents, category_id, author, tags);
      res.json({ id: info.lastInsertRowid });
    } catch (error) {
      res.status(500).json({ error: "Failed to create listing" });
    }
  });

  // Stripe Integration
  let stripe: any;
  const getStripe = () => {
    if (!stripe) {
      const key = process.env.STRIPE_SECRET_KEY;
      if (!key) {
        console.warn("STRIPE_SECRET_KEY is not set. Payments will not work.");
        return null;
      }
      import("stripe").then(({ default: Stripe }) => {
        stripe = new Stripe(key);
      });
    }
    return stripe;
  };

  app.post("/api/create-checkout-session", async (req, res) => {
    const { listingId } = req.body;
    const listing = db.prepare("SELECT * FROM listings WHERE id = ?").get(listingId);

    if (!listing) {
      return res.status(404).json({ error: "Listing not found" });
    }

    const stripeClient = getStripe();
    if (!stripeClient) {
      return res.status(500).json({ error: "Stripe is not configured" });
    }

    try {
      const session = await stripeClient.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: listing.title,
                description: listing.description,
              },
              unit_amount: listing.price_cents || 1000, // Default to $10 if 0
            },
            quantity: 1,
          },
        ],
        mode: "payment",
        success_url: `${process.env.APP_URL || 'http://localhost:3000'}/?session_id={CHECKOUT_SESSION_ID}&status=success`,
        cancel_url: `${process.env.APP_URL || 'http://localhost:3000'}/?status=cancel`,
        metadata: {
          listingId: listing.id.toString(),
        },
      });

      db.prepare("INSERT INTO orders (listing_id, stripe_session_id, amount_total) VALUES (?, ?, ?)")
        .run(listing.id, session.id, listing.price_cents);

      res.json({ id: session.id, url: session.url });
    } catch (error: any) {
      console.error("Stripe Session Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/order-status/:sessionId", async (req, res) => {
    const { sessionId } = req.params;
    const order = db.prepare("SELECT o.*, l.title as listing_title, l.link as listing_link FROM orders o JOIN listings l ON o.listing_id = l.id WHERE o.stripe_session_id = ?").get(sessionId);
    
    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    // In a real app, we'd verify with Stripe here if status is still 'pending'
    res.json(order);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
