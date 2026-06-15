const express = require('express');
const router = express.Router();
const { 
  getUsers, getUnreadCounts, getMessages, sendMessage, editMessage, deleteMessage, 
  createGroup, getGroups, addGroupParticipant, removeGroupParticipant, markAsSeen 
} = require('../controllers/chatController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.get('/users', protect, getUsers);
router.get('/unread', protect, getUnreadCounts);
router.get('/messages/:id', protect, getMessages);
router.post('/message', protect, upload.single('file'), sendMessage);

router.put('/message/:id', protect, editMessage);
router.delete('/message/:id', protect, deleteMessage);

router.post('/group/create', protect, createGroup);
router.get('/groups', protect, getGroups);
router.post('/group/add', protect, addGroupParticipant);
router.post('/group/remove', protect, removeGroupParticipant);

router.post('/messages/seen', protect, markAsSeen);

module.exports = router;
