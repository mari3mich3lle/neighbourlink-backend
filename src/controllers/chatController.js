const Message = require('../models/Message');
const User = require('../models/User');
const { Op } = require('sequelize');

// Generate deterministic chat ID
const generateChatId = (requestId, userId1, userId2) => {
  const sortedIds = [userId1, userId2].sort();
  return `${requestId}_${sortedIds[0]}_${sortedIds[1]}`;
};

exports.getOrCreateChat = async (req, res) => {
  try {
    const { requestId, otherUserId } = req.body;

    const chatId = generateChatId(requestId, req.user.id, otherUserId);

    res.status(200).json({
      success: true,
      chatId
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.getChatMessages = async (req, res) => {
  try {
    const { chatId } = req.params;

    const messages = await Message.findAll({
      where: { chatId },
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'profilePhoto']
        }
      ],
      order: [['createdAt', 'ASC']]
    });

    res.status(200).json({
      success: true,
      count: messages.length,
      messages
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.getUserChats = async (req, res) => {
  try {
    // Get all messages where user is sender or receiver
    const messages = await Message.findAll({
      where: {
        [Op.or]: [
          { senderId: req.user.id },
          { receiverId: req.user.id }
        ]
      },
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'profilePhoto']
        },
        {
          model: User,
          as: 'receiver',
          attributes: ['id', 'name', 'profilePhoto']
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    // Group by chatId and get latest message for each chat
    const chatsMap = new Map();
    
    messages.forEach(msg => {
      if (!chatsMap.has(msg.chatId)) {
        const otherUser = msg.senderId === req.user.id ? msg.receiver : msg.sender;
        chatsMap.set(msg.chatId, {
          chatId: msg.chatId,
          otherUser,
          lastMessage: msg.content,
          lastMessageTime: msg.createdAt,
          unreadCount: 0
        });
      }
      
      // Count unread messages
      if (msg.receiverId === req.user.id && !msg.isRead) {
        chatsMap.get(msg.chatId).unreadCount++;
      }
    });

    const chats = Array.from(chatsMap.values());

    res.status(200).json({
      success: true,
      count: chats.length,
      chats
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.markMessagesAsRead = async (req, res) => {
  try {
    const { chatId } = req.params;

    await Message.update(
      { isRead: true },
      { 
        where: { 
          chatId,
          receiverId: req.user.id,
          isRead: false
        }
      }
    );

    res.status(200).json({
      success: true,
      message: 'Messages marked as read'
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};