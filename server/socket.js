import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "./models/user.js";
import Message from "./models/message.js";

// manual cookie parser — avoids the buggy 'cookie' package import issue
const parseCookies = (cookieHeader) => {
  const cookies = {};
  if (!cookieHeader) return cookies;

  cookieHeader.split(";").forEach((pair) => {
    const [key, ...v] = pair.trim().split("=");
    cookies[key] = decodeURIComponent(v.join("="));
  });

  return cookies;
};

let io;
const onlineUsers = new Map(); // { userId: Set of socketIds }

export const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
  });

  // authenticate every socket connection using the jwt cookie
  io.use(async (socket, next) => {
    try {
      const rawCookies = socket.handshake.headers.cookie;
      if (!rawCookies) return next(new Error("No cookies sent"));

      const parsedCookies = parseCookies(rawCookies);
      const token = parsedCookies.jwt;
      if (!token) return next(new Error("No token"));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId).select("-password");
      if (!user) return next(new Error("User not found"));

      socket.user = user;
      next();
    } catch (err) {
      next(new Error("Authentication failed"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.user._id.toString();
    console.log(`User connected: ${socket.user.username} (${socket.id})`);

    // add this socket to the user's set of tabs
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // broadcast updated online count to everyone
    io.emit("online:count", onlineUsers.size);

    // ---- chat:history ----
    socket.on("chat:history", async (otherUserId) => {
      try {
        const messages = await Message.find({
          $or: [
            { sender: userId, receiver: otherUserId },
            { sender: otherUserId, receiver: userId },
          ],
        }).sort({ createdAt: 1 }); // oldest first

        socket.emit("chat:history", messages);
      } catch (err) {
        console.error("chat:history error:", err.message);
      }
    });

    // ---- chat:send ----
    socket.on("chat:send", async ({ to, text }) => {
      try {
        if (!text || !text.trim()) return;
        if (!to) return;

        const message = await Message.create({
          sender: userId,
          receiver: to,
          text: text.trim(),
        });

        // send to receiver's tabs
        const receiverSockets = onlineUsers.get(to);
        if (receiverSockets) {
          receiverSockets.forEach((socketId) => {
            io.to(socketId).emit("chat:message", message);
          });
        }

        // send to sender's own other tabs too
        const senderSockets = onlineUsers.get(userId);
        if (senderSockets) {
          senderSockets.forEach((socketId) => {
            io.to(socketId).emit("chat:message", message);
          });
        }

        // update receiver's unread badge count for this sender
        const unreadCount = await Message.countDocuments({
          sender: userId,
          receiver: to,
          read: false,
        });

        if (receiverSockets) {
          receiverSockets.forEach((socketId) => {
            io.to(socketId).emit("chat:unread:update", {
              userId: userId,
              count: unreadCount,
            });
          });
        }
      } catch (err) {
        console.error("chat:send error:", err.message);
      }
    });

    // ---- chat:unread ----
    socket.on("chat:unread", async () => {
      try {
        const unreadMessages = await Message.aggregate([
          { $match: { receiver: new mongoose.Types.ObjectId(userId), read: false } },
          { $group: { _id: "$sender", count: { $sum: 1 } } },
        ]);

        const result = unreadMessages.map((item) => ({
          userId: item._id.toString(),
          count: item.count,
        }));

        socket.emit("chat:unread", result);
      } catch (err) {
        console.error("chat:unread error:", err.message);
      }
    });

    // ---- chat:read ----
    socket.on("chat:read", async (otherUserId) => {
      try {
        await Message.updateMany(
          { sender: otherUserId, receiver: userId, read: false },
          { $set: { read: true } }
        );

        // tell this user's own tabs the badge is now 0
        const senderSockets = onlineUsers.get(userId);
        if (senderSockets) {
          senderSockets.forEach((socketId) => {
            io.to(socketId).emit("chat:unread:update", {
              userId: otherUserId,
              count: 0,
            });
          });
        }
      } catch (err) {
        console.error("chat:read error:", err.message);
      }
    });

    // ---- chat:typing (bonus) ----
    socket.on("chat:typing", ({ to }) => {
      const receiverSockets = onlineUsers.get(to);
      if (receiverSockets) {
        receiverSockets.forEach((socketId) => {
          io.to(socketId).emit("chat:typing", { from: userId });
        });
      }
    });

    // ---- disconnect ----
    socket.on("disconnect", () => {
      console.log(`User disconnected: ${socket.user.username} (${socket.id})`);

      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        // only remove user from online list when ALL their tabs are closed
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
        }
      }

      io.emit("online:count", onlineUsers.size);
    });
  });
};

export const getIO = () => io;
export const getOnlineUsers = () => onlineUsers;