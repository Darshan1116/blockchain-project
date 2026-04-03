import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { blockchainService } from "./src/blockchainService";
import Database from "better-sqlite3";
import crypto from "crypto";
import archiver from "archiver";
import path from "path";
import nodemailer from "nodemailer";

dotenv.config();

// OTP Store
const otpStore = new Map<string, { otp: string, expires: number }>();

// Setup Nodemailer
let transporter: nodemailer.Transporter;
async function setupMailer() {
  try {
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_PORT === '465',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        }
      });
      console.log("Using configured SMTP server.");
    } else {
      // Fallback to Ethereal
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        }
      });
      console.log("Using Ethereal Email for testing. Check console for preview URLs.");
    }
  } catch (err) {
    console.error("Failed to setup mailer:", err);
  }
}
setupMailer();

// Initialize Database
const db = new Database("tickets.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    name TEXT,
    date TEXT,
    location TEXT,
    total_tickets INTEGER,
    price REAL DEFAULT 0,
    public_key TEXT,
    private_key TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tickets (
    token_id TEXT PRIMARY KEY,
    owner_address TEXT,
    event_name TEXT,
    is_used INTEGER DEFAULT 0,
    encrypted_secret TEXT,
    blockchain_hash TEXT,
    event_id TEXT,
    event_date TEXT,
    event_time TEXT,
    event_location TEXT,
    price REAL DEFAULT 0,
    status TEXT DEFAULT 'Available',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS user_keys (
    address TEXT PRIMARY KEY,
    public_key TEXT,
    private_key TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Migration: Add missing columns if they don't exist
try {
  const tableInfo = db.prepare("PRAGMA table_info(tickets)").all() as any[];
  const columnNames = tableInfo.map(col => col.name);
  
  if (!columnNames.includes('encrypted_secret')) {
    console.log("Adding encrypted_secret column to tickets table...");
    db.exec("ALTER TABLE tickets ADD COLUMN encrypted_secret TEXT");
  }
  if (!columnNames.includes('blockchain_hash')) {
    console.log("Adding blockchain_hash column to tickets table...");
    db.exec("ALTER TABLE tickets ADD COLUMN blockchain_hash TEXT");
  }
  if (!columnNames.includes('event_id')) {
    console.log("Adding event_id column to tickets table...");
    db.exec("ALTER TABLE tickets ADD COLUMN event_id TEXT");
  }
  if (!columnNames.includes('event_date')) {
    console.log("Adding event_date column to tickets table...");
    db.exec("ALTER TABLE tickets ADD COLUMN event_date TEXT");
  }
  if (!columnNames.includes('event_location')) {
    console.log("Adding event_location column to tickets table...");
    db.exec("ALTER TABLE tickets ADD COLUMN event_location TEXT");
  }
  if (!columnNames.includes('event_time')) {
    console.log("Adding event_time column to tickets table...");
    db.exec("ALTER TABLE tickets ADD COLUMN event_time TEXT");
  }
  if (!columnNames.includes('status')) {
    console.log("Adding status column to tickets table...");
    db.exec("ALTER TABLE tickets ADD COLUMN status TEXT DEFAULT 'Available'");
  }
  if (!columnNames.includes('price')) {
    console.log("Adding price column to tickets table...");
    db.exec("ALTER TABLE tickets ADD COLUMN price REAL DEFAULT 0");
  }

  const eventTableInfo = db.prepare("PRAGMA table_info(events)").all() as any[];
  const eventColumnNames = eventTableInfo.map(col => col.name);
  if (!eventColumnNames.includes('price')) {
    console.log("Adding price column to events table...");
    db.exec("ALTER TABLE events ADD COLUMN price REAL DEFAULT 0");
  }
} catch (err) {
  console.error("Migration failed:", err);
}

// Verify table structure
try {
  const columns = db.prepare("PRAGMA table_info(tickets)").all();
  console.log("Database 'tickets' table structure:", JSON.stringify(columns));
} catch (err) {
  console.error("Database check failed:", err);
}

// Test write
try {
  // db.prepare("INSERT INTO tickets (token_id, owner_address, event_name) VALUES (?, ?, ?)").run("test-" + Date.now(), "0x0", "Test Event");
  console.log("Database write test skipped");
} catch (err) {
  console.error("Database write test failed:", err);
}

// Log current tickets
try {
  // Migration: Update test tickets to user address
  db.prepare("UPDATE tickets SET owner_address = ? WHERE owner_address = '0x0'").run('0x71C7656EC7ab88b098defB751B7401B5f6d8976F');
  
  const allTickets = db.prepare("SELECT * FROM tickets").all();
  console.log(`Current tickets in DB (${allTickets.length}):`, JSON.stringify(allTickets.slice(0, 5)));
  
  // Sync mock blockchain with DB
  if (blockchainService.isMock()) {
    allTickets.forEach((t: any) => {
      blockchainService.seedMockTicket(t.token_id, t.owner_address, t.event_name, t.is_used === 1);
    });
    console.log("Mock blockchain synced with database.");
  }
} catch (err) {
  console.error("Database read test failed:", err);
}

async function startServer() {
  console.log("Initializing Express app...");
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => res.json({ status: "ok" }));

  // OTP Routes
  app.post("/api/auth/send-otp", async (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "Email is required" });

    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    otpStore.set(email, { otp, expires: Date.now() + 10 * 60 * 1000 }); // 10 mins

    try {
      if (!transporter) {
        throw new Error("Mailer not initialized");
      }
      const info = await transporter.sendMail({
        from: '"BlockTicket" <noreply@blockticket.com>',
        to: email,
        subject: "Your BlockTicket Login OTP",
        text: `Your OTP is: ${otp}. It is valid for 10 minutes.`,
        html: `<b>Your OTP is: ${otp}</b><br>It is valid for 10 minutes.`
      });

      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        console.log("Preview URL: %s", previewUrl);
        res.json({ success: true, previewUrl });
      } else {
        res.json({ success: true });
      }
    } catch (error) {
      console.error("Error sending email:", error);
      res.status(500).json({ error: "Failed to send OTP" });
    }
  });

  app.post("/api/auth/verify-otp", (req, res) => {
    const { email, otp } = req.body;
    const record = otpStore.get(email);

    if (!record) return res.status(400).json({ error: "No OTP requested for this email" });
    if (Date.now() > record.expires) {
      otpStore.delete(email);
      return res.status(400).json({ error: "OTP expired" });
    }
    if (record.otp !== otp) return res.status(400).json({ error: "Invalid OTP" });

    otpStore.delete(email);
    res.json({ success: true });
  });

  app.get("/api/download-code", (req, res) => {
    try {
      res.attachment("blockticket-source.zip");
      const archive = archiver("zip", { zlib: { level: 9 } });
      
      archive.on("error", (err) => {
        res.status(500).send({ error: err.message });
      });

      archive.pipe(res);

      archive.glob("**/*", {
        cwd: process.cwd(),
        ignore: ["node_modules/**", "dist/**", ".git/**", "tickets.db", "tickets.db-journal"]
      });

      archive.finalize();
    } catch (err: any) {
      console.error("Download Error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Key Management
  app.post("/api/keys/register", (req, res) => {
    try {
      const { address } = req.body;
      if (!address) return res.status(400).json({ error: "Address required" });

      // Check if keys already exist
      const existing = db.prepare("SELECT public_key FROM user_keys WHERE address = ?").get(address) as any;
      if (existing) {
        return res.json({ publicKey: existing.public_key });
      }

      // Generate RSA Key Pair
      const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
      });

      db.prepare("INSERT INTO user_keys (address, public_key, private_key) VALUES (?, ?, ?)")
        .run(address, publicKey, privateKey);

      res.json({ publicKey });
    } catch (error: any) {
      console.error("Key registration error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/keys/:address", (req, res) => {
    const key = db.prepare("SELECT public_key FROM user_keys WHERE address = ?").get(req.params.address) as any;
    if (!key) return res.status(404).json({ error: "Keys not found" });
    res.json({ publicKey: key.public_key });
  });
  
  // Events & Batch Tickets
  app.delete("/api/admin/reset", async (req, res) => {
    try {
      db.prepare("DELETE FROM tickets").run();
      db.prepare("DELETE FROM events").run();
      
      res.json({ success: true, message: "All tickets and events have been cleared." });
    } catch (error: any) {
      console.error("Reset error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/events", async (req, res) => {
    try {
      const { name, date, time, location, totalTickets, price } = req.body;
      const eventId = name.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 10) + '-' + Date.now().toString().slice(-4);
      const ticketPrice = parseFloat(price) || 0;

      // Generate RSA Key Pair for Event
      const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
      });

      db.prepare("INSERT INTO events (id, name, date, location, total_tickets, price, public_key, private_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run(eventId, name, date, location, totalTickets, ticketPrice, publicKey, privateKey);

      const insertTicket = db.prepare("INSERT INTO tickets (token_id, event_id, event_name, event_date, event_time, event_location, price, status, encrypted_secret, blockchain_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
      
      const tickets = [];
      const prefix = name.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 8);
      
      db.transaction(() => {
        for (let i = 1; i <= totalTickets; i++) {
          const tokenId = `${prefix}-${i.toString().padStart(3, '0')}`;
          
          // Cryptographic Proof
          const timestamp = Date.now().toString();
          const ticketData = `${name}-${tokenId}-${timestamp}`;
          const blockchainHash = crypto.createHash('sha256').update(ticketData).digest('hex');
          
          const secret = crypto.randomBytes(32).toString('hex');
          const encryptedSecret = crypto.publicEncrypt(
            publicKey,
            Buffer.from(secret)
          ).toString('base64');

          insertTicket.run(tokenId, eventId, name, date, time, location, ticketPrice, 'Available', encryptedSecret, blockchainHash);
          tickets.push(tokenId);
        }
      })();

      res.json({ success: true, eventId, ticketsGenerated: tickets.length });
    } catch (error: any) {
      console.error("POST /api/admin/events error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/events", (req, res) => {
    try {
      const events = db.prepare(`
        SELECT e.*, 
               (SELECT COUNT(*) FROM tickets WHERE event_id = e.id) as total_tickets,
               (SELECT COUNT(*) FROM tickets WHERE event_id = e.id AND status = 'Booked') as sold_tickets,
               (SELECT COUNT(*) FROM tickets WHERE event_id = e.id AND is_used = 1) as used_tickets
        FROM events e
        ORDER BY e.created_at DESC
      `).all();
      res.json(events);
    } catch (error: any) {
      console.error("GET /api/admin/events error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/events/:id/tickets", (req, res) => {
    try {
      const tickets = db.prepare(`
        SELECT t.*, e.public_key, e.private_key 
        FROM tickets t
        JOIN events e ON t.event_id = e.id
        WHERE t.event_id = ?
        ORDER BY t.token_id ASC
      `).all(req.params.id);
      res.json(tickets);
    } catch (error: any) {
      console.error("GET /api/admin/events/:id/tickets error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/events/available", (req, res) => {
    try {
      const events = db.prepare(`
        SELECT e.id, e.name, e.date, e.location,
               (SELECT event_time FROM tickets WHERE event_id = e.id LIMIT 1) as time,
               (SELECT COUNT(*) FROM tickets WHERE event_id = e.id AND status = 'Available') as available_tickets
        FROM events e
        WHERE available_tickets > 0
        ORDER BY e.created_at DESC
      `).all();
      res.json(events);
    } catch (error: any) {
      console.error("GET /api/events/available error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/buy-ticket", async (req, res) => {
    try {
      const { eventId, quantity, userAddress } = req.body;
      
      const availableTickets = db.prepare("SELECT token_id FROM tickets WHERE event_id = ? AND status = 'Available' LIMIT ?").all(eventId, quantity) as any[];
      
      if (availableTickets.length < quantity) {
        return res.status(400).json({ error: "Not enough tickets available" });
      }

      const updateTicket = db.prepare("UPDATE tickets SET owner_address = ?, status = 'Booked' WHERE token_id = ?");
      
      const purchasedIds: string[] = [];
      db.transaction(() => {
        for (const ticket of availableTickets) {
          updateTicket.run(userAddress, ticket.token_id);
          purchasedIds.push(ticket.token_id);
          
          // Sync with mock blockchain if needed
          if (blockchainService.isMock()) {
            const event = db.prepare("SELECT name FROM events WHERE id = ?").get(eventId) as any;
            blockchainService.seedMockTicket(ticket.token_id, userAddress, event.name, false);
          }
        }
      })();

      res.json({ success: true, tickets: purchasedIds });
    } catch (error: any) {
      console.error("POST /api/buy-ticket error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/create-ticket", async (req, res) => {
    try {
      const { owner, eventName, date, time, location } = req.body;
      
      // 1. Get User's Public Key
      let userKey = db.prepare("SELECT public_key FROM user_keys WHERE address = ?").get(owner) as any;
      
      // Auto-register if not exists for demo purposes
      if (!userKey) {
        const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
          modulusLength: 2048,
          publicKeyEncoding: { type: 'spki', format: 'pem' },
          privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
        });
        db.prepare("INSERT INTO user_keys (address, public_key, private_key) VALUES (?, ?, ?)")
          .run(owner, publicKey, privateKey);
        userKey = { public_key: publicKey };
      }

      // 2. Generate a Secret and Encrypt it with RSA
      const secret = crypto.randomBytes(32).toString('hex');
      const encryptedSecret = crypto.publicEncrypt(
        userKey.public_key,
        Buffer.from(secret)
      ).toString('base64');

      // 3. Mint on Blockchain
      const result = await blockchainService.mintTicket(owner, eventName);
      const tokenId = result.tokenId || Math.floor(Math.random() * 1000000).toString();
      
      // 4. Create Blockchain-style Hash
      const ticketData = `${tokenId}-${owner}-${eventName}-${secret}`;
      const blockchainHash = crypto.createHash('sha256').update(ticketData).digest('hex');

      // 5. Store in DB
      const eventDate = date || '';
      const eventTime = time || '';
      const eventLocation = location || '';

      db.prepare("INSERT INTO tickets (token_id, owner_address, event_name, encrypted_secret, blockchain_hash, event_date, event_time, event_location) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run(tokenId, owner, eventName, encryptedSecret, blockchainHash, eventDate, eventTime, eventLocation);

      res.json({ ...result, tokenId, encryptedSecret, blockchainHash });
    } catch (error: any) {
      console.error("POST /api/create-ticket error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/my-tickets/:address", (req, res) => {
    try {
      const { address } = req.params;
      if (!address) {
        return res.status(400).json({ error: "Address parameter is required" });
      }
      console.log(`Fetching tickets for address: ${address}`);
      let tickets;
      if (address === 'all') {
        tickets = db.prepare("SELECT * FROM tickets ORDER BY created_at DESC").all();
      } else {
        tickets = db.prepare("SELECT * FROM tickets WHERE owner_address = ? ORDER BY created_at DESC").all(address);
      }
      console.log(`Found ${tickets.length} tickets for address: ${address}`);
      res.json(tickets);
    } catch (error: any) {
      console.error("GET /api/my-tickets error:", error);
      res.status(500).json({ error: error.message, stack: error.stack });
    }
  });

  app.post("/api/verify-ticket", async (req, res) => {
    try {
      const { ticketId } = req.body;
      let blockchainResult;
      try {
        blockchainResult = await blockchainService.verifyTicket(ticketId);
      } catch (err) {
        // Fallback to DB if mock blockchain fails (e.g. after server restart)
        const dbTicket = db.prepare("SELECT * FROM tickets WHERE token_id = ?").get(ticketId) as any;
        if (!dbTicket) throw new Error("Ticket not found");
        blockchainResult = {
          isValid: dbTicket.is_used === 0,
          ticket: {
            ticketId: dbTicket.token_id,
            eventName: dbTicket.event_name,
            ownerAddress: dbTicket.owner_address,
            used: dbTicket.is_used === 1
          }
        };
      }
      
      // Enrich with DB data
      const dbTicket = db.prepare("SELECT encrypted_secret, blockchain_hash FROM tickets WHERE token_id = ?").get(ticketId) as any;
      
      res.json({ 
        ...blockchainResult, 
        encrypted_secret: dbTicket?.encrypted_secret,
        blockchain_hash: dbTicket?.blockchain_hash
      });
    } catch (error: any) {
      console.error("POST /api/verify-ticket error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/mark-used", async (req, res) => {
    try {
      const { ticketId } = req.body;
      let result;
      try {
        result = await blockchainService.markUsed(ticketId);
      } catch (err) {
        result = { success: true, transactionHash: "0x_mock_fallback_" + Math.random().toString(16).slice(2) };
      }
      
      db.prepare("UPDATE tickets SET is_used = 1 WHERE token_id = ?").run(ticketId);
      
      res.json(result);
    } catch (error: any) {
      console.error("POST /api/mark-used error:", error);
      res.status(500).json({ error: error.message, stack: error.stack });
    }
  });

  app.post("/api/transfer-ticket", async (req, res) => {
    try {
      const { ticketId, newOwner } = req.body;
      let result;
      try {
        result = await blockchainService.transferTicket(ticketId, newOwner);
      } catch (err) {
        result = { success: true, transactionHash: "0x_mock_fallback_" + Math.random().toString(16).slice(2) };
      }
      
      db.prepare("UPDATE tickets SET owner_address = ? WHERE token_id = ?").run(newOwner, ticketId);
      
      res.json(result);
    } catch (error: any) {
      console.error("POST /api/transfer-ticket error:", error);
      res.status(500).json({ error: error.message, stack: error.stack });
    }
  });

  app.get("/api/ticket/:id", async (req, res) => {
    try {
      console.log(`Fetching ticket details for ID: ${req.params.id}`);
      let blockchainTicket;
      try {
        blockchainTicket = await blockchainService.getTicket(req.params.id);
      } catch (err) {
        const dbTicket = db.prepare("SELECT * FROM tickets WHERE token_id = ?").get(req.params.id) as any;
        if (!dbTicket) throw new Error("Ticket not found");
        blockchainTicket = {
          ticketId: dbTicket.token_id,
          eventName: dbTicket.event_name,
          ownerAddress: dbTicket.owner_address,
          used: dbTicket.is_used === 1
        };
      }
      
      // Enrich with DB data
      const dbTicket = db.prepare("SELECT encrypted_secret, blockchain_hash, event_date, event_time, event_location FROM tickets WHERE token_id = ?").get(req.params.id) as any;
      
      res.json({ 
        ...blockchainTicket, 
        encrypted_secret: dbTicket?.encrypted_secret,
        blockchain_hash: dbTicket?.blockchain_hash,
        event_date: dbTicket?.event_date,
        event_time: dbTicket?.event_time,
        event_location: dbTicket?.event_location
      });
    } catch (error: any) {
      console.error(`Error fetching ticket ${req.params.id}:`, error.message);
      res.status(404).json({ error: error.message });
    }
  });

  app.get("/api/admin/all-tickets", (req, res) => {
    try {
      const tickets = db.prepare(`
        SELECT t.*, e.public_key, e.private_key 
        FROM tickets t 
        LEFT JOIN events e ON t.event_id = e.id 
        ORDER BY t.created_at DESC
      `).all();
      res.json(tickets);
    } catch (error: any) {
      console.error("GET /api/admin/all-tickets error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/all-keys", (req, res) => {
    try {
      const keys = db.prepare("SELECT * FROM user_keys ORDER BY created_at DESC").all();
      res.json(keys);
    } catch (error: any) {
      console.error("GET /api/admin/all-keys error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite Integration
  const vite = await createViteServer({
    server: { 
      middlewareMode: true,
      watch: null,
      hmr: false
    },
    appType: "spa",
  });
  app.use(vite.middlewares);

  console.log("Starting to listen on port 3000...");
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(console.error);
