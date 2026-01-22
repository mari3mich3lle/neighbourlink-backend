const jwt = require('jsonwebtoken');
const Message = require('../models/Message');
const User = require('../models/User');

const initializeSocket = (io) => {
  // Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findByPk(decoded.id);

      if (!user) {
        return next(new Error('User not found'));
      }

      socket.userId = user.id;
      socket.userName = user.name;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.userId} (${socket.userName})`);

    // Join user's personal room
    socket.join(socket.userId);

    // Join chat room
    socket.on('join_chat', (chatId) => {
      socket.join(chatId);
      console.log(`User ${socket.userId} joined chat: ${chatId}`);
    });

    // Leave chat room
    socket.on('leave_chat', (chatId) => {
      socket.leave(chatId);
      console.log(`User ${socket.userId} left chat: ${chatId}`);
    });

    // Send message
    socket.on('send_message', async (data) => {
      try {
        const { chatId, receiverId, content } = data;

        // Save message to database
        const message = await Message.create({
          chatId,
          senderId: socket.userId,
          receiverId,
          content,
          isRead: false
        });

        // Get sender info
        const sender = await User.findByPk(socket.userId, {
          attributes: ['id', 'name', 'profilePhoto']
        });

        const messageData = {
          id: message.id,
          chatId: message.chatId,
          senderId: message.senderId,
          receiverId: message.receiverId,
          content: message.content,
          isRead: message.isRead,
          createdAt: message.createdAt,
          sender: sender
        };

        // Emit to chat room
        io.to(chatId).emit('new_message', messageData);

        // Emit notification to receiver
        io.to(receiverId).emit('message_notification', {
          chatId,
          senderId: socket.userId,
          senderName: socket.userName,
          content,
          timestamp: message.createdAt
        });

      } catch (error) {
        console.error('Error sending message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Typing indicator
    socket.on('typing', (data) => {
      const { chatId, receiverId } = data;
      io.to(receiverId).emit('user_typing', {
        chatId,
        userId: socket.userId,
        userName: socket.userName
      });
    });

    socket.on('stop_typing', (data) => {
      const { chatId, receiverId } = data;
      io.to(receiverId).emit('user_stop_typing', {
        chatId,
        userId: socket.userId
      });
    });

    // Disconnect
    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.userId}`);
    });
  });

  return io;
};

module.exports = initializeSocket;