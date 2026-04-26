import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
    },
  });

  const PORT = Number(process.env.PORT || 5173);

  app.use(express.json());

  // Socket.io Real-time Event Bus
  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);

    // Join room based on hotelCode or role
    socket.on("join-room", (roomName) => {
      socket.join(roomName);
      console.log(`Socket ${socket.id} joined room: ${roomName}`);
    });

    // Broadcast GPS location
    socket.on("responder-location", (data) => {
      // data: { alertId, latitude, longitude, heading, eta }
      io.to(`alert-${data.alertId}`).emit("location-update", data);
    });

    // Chat messages
    socket.on("send-message", (data) => {
      // data: { alertId, senderId, senderName, text, timestamp }
      io.to(`alert-${data.alertId}`).emit("new-message", data);
    });

    socket.on("disconnect", () => {
      console.log("Client disconnected:", socket.id);
    });
  });

  // Gemini AI Classification Endpoint
  app.post("/api/classify-alert", async (req, res) => {
    try {
      const { text, hotelName, floor, room } = req.body;
      
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: "Gemini API key not configured" });
      }

      const prompt = `
        You are CrisisLink AI triage assistant. 
        Context: An emergency alert was raised by a guest at ${hotelName}, Floor ${floor}, Room ${room}.
        Guest message: "${text || "No descriptive text provided"}"
        
        Tasks:
        1. Classify the alert type as one of: fire, medical, security, or general.
        2. Determine severity: critical, high, or medium.
        3. Generate a short, life-saving instruction for the guest in clear, direct language.
        4. Detect the guest language and translate the instruction.
        
        Respond ONLY with a JSON object in this format:
        {
          "type": "fire" | "medical" | "security" | "general",
          "severity": "critical" | "high" | "medium",
          "instruction": "string in English",
          "translatedInstruction": "string in detected language",
          "language": "string (e.g. Tamil, Chinese, French)"
        }
      `;

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const result = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });
      const responseText = result.text || "";
      
      // Basic JSON cleaning if needed
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      const classification = jsonMatch ? JSON.parse(jsonMatch[0]) : {
        type: "general",
        severity: "critical",
        instruction: "Help is on the way. Stay calm and await instructions.",
        translatedInstruction: "Help is on the way. Stay calm and await instructions.",
        language: "English"
      };

      res.json(classification);
    } catch (error) {
      console.error("AI Classification Error:", error);
      res.status(500).json({ error: "Failed to classify alert" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`CrisisLink server running on http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);
