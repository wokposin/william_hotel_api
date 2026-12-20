/**
 * @file Main server setup
 * @description Express server with WebSocket (Socket.IO) support.
 */

import { webcrypto } from "node:crypto";

// Make Web Crypto available for @simplewebauthn/server
if (!globalThis.crypto) {
  globalThis.crypto = webcrypto as Crypto;
}

import app from "./app";
import dotenv from "dotenv";
import http from "http";
import { Server } from "socket.io";

dotenv.config();

const PORT: number = Number(process.env.PORT) || 3001;

// --- Create HTTP server from Express app ---
const server = http.createServer(app);

// --- Attach Socket.IO server ---
export const io = new Server(server);

// --- WebSocket connection ---
io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);

  // Join hotel room
  socket.on("join_hotel", (hotelId: string) => {
    socket.join(hotelId);
    console.log(`Socket ${socket.id} joined hotel room: ${hotelId}`);
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

// --- Start server ---
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
