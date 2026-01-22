const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const { protect } = require('../middleware/auth');

router.post('/create', protect, chatController.getOrCreateChat);
router.get('/list', protect, chatController.getUserChats);
router.get('/:chatId/messages', protect, chatController.getChatMessages);
router.put('/:chatId/read', protect, chatController.markMessagesAsRead);

module.exports = router;