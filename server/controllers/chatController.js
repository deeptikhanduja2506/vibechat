const User = require('../models/User');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');

const getUsers = async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } }).select('-password');
    res.json(users);
  } catch (error) { res.status(500).json({ message: error.message }); }
};

const getUnreadCounts = async (req, res) => {
  try {
    const unreadMessages = await Message.aggregate([
      { $match: { receiverId: req.user._id, seenStatus: false } },
      { $group: { _id: "$senderId", count: { $sum: 1 } } }
    ]);
    res.json(unreadMessages);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const getMessages = async (req, res) => {
  try {
    const { id } = req.params;
    const senderId = req.user._id;

    const messages = await Message.find({
      $or: [
        { senderId, receiverId: id },
        { senderId: id, receiverId: senderId },
        { conversationId: id }
      ]
    }).sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) { res.status(500).json({ message: error.message }); }
};

const sendMessage = async (req, res) => {
  try {
    const { receiverId, conversationId, message, isDisappearing } = req.body;
    const senderId = req.user._id;

    if (receiverId === 'AI_ASSISTANT') {
      const userMessage = await Message.create({ senderId, receiverId: null, conversationId: null, message }); 
      return res.status(201).json(userMessage); 
    }

    let messageType = 'text';
    let fileUrl = null;

    if (req.file) {
      fileUrl = `/uploads/${req.file.filename}`;
      if (req.file.mimetype.includes('pdf')) messageType = 'pdf';
      else if (req.file.mimetype.includes('word')) messageType = 'docx';
      else messageType = 'image';
    }

    const newMessage = await Message.create({ 
      senderId, 
      receiverId: receiverId || undefined, 
      conversationId: conversationId || undefined, 
      message, 
      messageType, 
      fileUrl,
      isDisappearing: isDisappearing === 'true' || isDisappearing === true
    });
    
    if (receiverId && !conversationId) {
      let conversation = await Conversation.findOne({
        isGroup: false,
        participants: { $all: [senderId, receiverId] }
      });
      if (!conversation) {
        await Conversation.create({ participants: [senderId, receiverId], lastMessage: newMessage._id });
      } else {
        await Conversation.findByIdAndUpdate(conversation._id, { lastMessage: newMessage._id });
      }
    } else if (conversationId) {
       await Conversation.findByIdAndUpdate(conversationId, { lastMessage: newMessage._id });
    }

    res.status(201).json(newMessage);
  } catch (error) { res.status(500).json({ message: error.message }); }
};

const editMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body;
    const updated = await Message.findOneAndUpdate(
      { _id: id, senderId: req.user._id },
      { message, isEdited: true },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'Not found or unauthorized' });
    res.json(updated);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const deleteMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Message.findOneAndUpdate(
      { _id: id, senderId: req.user._id },
      { isDeleted: true, message: 'This message was deleted', fileUrl: null },
      { new: true }
    );
    if (!deleted) return res.status(404).json({ message: 'Not found or unauthorized' });
    res.json(deleted);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const createGroup = async (req, res) => {
  try {
    const { groupName, participants } = req.body;
    const parsedParticipants = Array.isArray(participants) ? participants : JSON.parse(participants);
    parsedParticipants.push(req.user._id);

    const group = await Conversation.create({
      isGroup: true,
      groupName,
      groupAdmin: req.user._id,
      participants: parsedParticipants
    });

    res.status(201).json(group);
  } catch (error) { res.status(500).json({ message: error.message }); }
};

const getGroups = async (req, res) => {
  try {
    const groups = await Conversation.find({ isGroup: true, participants: req.user._id }).populate('participants', '-password');
    res.json(groups);
  } catch (error) { res.status(500).json({ message: error.message }); }
};

const addGroupParticipant = async (req, res) => {
  try {
    const { groupId, userId } = req.body;
    const group = await Conversation.findOne({ _id: groupId });
    if (!group) return res.status(404).json({ message: 'Group not found' });
    
    if (!group.participants.includes(userId)) {
      group.participants.push(userId);
      await group.save();
    }
    res.json(group);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const removeGroupParticipant = async (req, res) => {
  try {
    const { groupId, userId } = req.body;
    const group = await Conversation.findOne({ _id: groupId });
    if (!group) return res.status(404).json({ message: 'Group not found' });
    
    group.participants = group.participants.filter(p => p.toString() !== userId);
    await group.save();
    res.json(group);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const markAsSeen = async (req, res) => {
  try {
    const { messageIds } = req.body;
    
    const messages = await Message.find({ _id: { $in: messageIds } });
    
    const bulkOps = messages.map(msg => {
      let updateDoc = { seenStatus: true };
      if (msg.isDisappearing && !msg.expiresAt) {
        updateDoc.expiresAt = new Date(Date.now() + 10000); // 10 seconds TTL
      }
      return {
        updateOne: {
          filter: { _id: msg._id },
          update: { $set: updateDoc }
        }
      };
    });

    if (bulkOps.length > 0) {
      await Message.bulkWrite(bulkOps);
    }
    
    res.json({ success: true });
  } catch (error) { res.status(500).json({ message: error.message }); }
};

module.exports = { 
  getUsers, getUnreadCounts, getMessages, sendMessage, editMessage, deleteMessage, 
  createGroup, getGroups, addGroupParticipant, removeGroupParticipant, markAsSeen 
};
