require('dotenv').config();
console.log("--- SYSTEM BOOT CHECK ---");
console.log("Email User loaded:", process.env.EMAIL_USER ? "YES" : "NO");
console.log("Email Pass loaded:", process.env.EMAIL_PASS ? "YES" : "NO");
console.log("Gemini Key loaded:", process.env.GEMINI_API_KEY ? "YES" : "NO");
console.log("-------------------------");

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./server/config/db');
const jwt = require('jsonwebtoken');
const { GoogleGenerativeAI } = require('@google/generative-ai');

connectDB();

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE'] } });

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

const fs = require('fs');
if (!fs.existsSync('./public/uploads')){
    fs.mkdirSync('./public/uploads', { recursive: true });
}

const authRoutes = require('./server/routes/authRoutes');
const chatRoutes = require('./server/routes/chatRoutes');

app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);

// Socket Auth
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Authentication error'));
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
    socket.userId = decoded.id; 
    next();
  } catch (err) {
    next(new Error('Authentication error'));
  }
});

let genAI = null;
try {
  const apiKey = (process.env.GEMINI_API_KEY || '').replace(/['"‘“’ ”]/g, '').trim();
  genAI = new GoogleGenerativeAI(apiKey);
} catch (initErr) {
  console.error("Failed to initialize GoogleGenerativeAI:", initErr);
}

const onlineUsers = new Map();

io.on('connection', (socket) => {
  const userId = socket.userId;
  onlineUsers.set(userId, socket.id);
  io.emit('update_online_users', Array.from(onlineUsers.keys()));

  socket.on('join_group', (groupId) => {
    socket.join(groupId);
  });

  socket.on('send_message', async (data) => {
    const { receiverId, conversationId, savedMessage } = data;
    if (receiverId && !conversationId) {
      const receiverSocketId = onlineUsers.get(receiverId);
      if (receiverSocketId) io.to(receiverSocketId).emit('receive_message', savedMessage);
    } else if (conversationId) {
      socket.to(conversationId).emit('receive_message', savedMessage);
    }
  });

  socket.on('edit_message', (data) => {
    const { receiverId, conversationId, updatedMessage } = data;
    if (receiverId && !conversationId) {
      const receiverSocketId = onlineUsers.get(receiverId);
      if (receiverSocketId) io.to(receiverSocketId).emit('message_edited', updatedMessage);
    } else if (conversationId) {
      socket.to(conversationId).emit('message_edited', updatedMessage);
    }
  });

  socket.on('delete_message', (data) => {
    const { receiverId, conversationId, deletedMessage } = data;
    if (receiverId && !conversationId) {
      const receiverSocketId = onlineUsers.get(receiverId);
      if (receiverSocketId) io.to(receiverSocketId).emit('message_deleted', deletedMessage);
    } else if (conversationId) {
      socket.to(conversationId).emit('message_deleted', deletedMessage);
    }
  });

  socket.on('typing', (data) => {
    const { receiverId, conversationId, senderName } = data;
    if (receiverId && !conversationId) {
      const receiverSocketId = onlineUsers.get(receiverId);
      if (receiverSocketId) io.to(receiverSocketId).emit('display_typing', { senderName });
    } else if (conversationId) {
      socket.to(conversationId).emit('display_typing', { senderName });
    }
  });

  socket.on('messages_seen', (data) => {
     const senderSocketId = onlineUsers.get(data.senderId);
     if(senderSocketId) io.to(senderSocketId).emit('update_seen_status', data);
  });

  socket.on('ai_message', async (data) => {
     try {
       if (!genAI) {
         throw new Error("Generative AI was not initialized. Check your GEMINI_API_KEY format.");
       }
       const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
       const result = await model.generateContent(data.message);
       const response = await result.response;
       const text = response.text();
       
       const aiResponse = {
         _id: Date.now().toString(),
         senderId: 'AI_ASSISTANT',
         message: text,
         createdAt: new Date(),
         messageType: 'text',
         seenStatus: true
       };
       socket.emit('receive_message', aiResponse);
     } catch (error) {
       console.error("--- GEMINI API ERROR ---");
       console.error(error);
       console.error("------------------------");
       
       let errorText = "I'm having trouble processing that request right now. Please verify my configuration.";
       
       if (error.message && error.message.includes('API_KEY_INVALID')) {
         errorText = "My API Key is invalid. Please ensure the GEMINI_API_KEY format is correct in the environment variable.";
       }

       socket.emit('receive_message', {
         _id: Date.now().toString(),
         senderId: 'AI_ASSISTANT',
         message: errorText,
         createdAt: new Date(),
         messageType: 'text',
         seenStatus: true
       });
     }
  });

  socket.on('disconnect', () => {
    onlineUsers.delete(userId);
    io.emit('update_online_users', Array.from(onlineUsers.keys()));
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => { console.log(`Server running on port ${PORT}`); });
