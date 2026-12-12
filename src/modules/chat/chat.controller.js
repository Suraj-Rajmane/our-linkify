const Chat = require("./chat.model");
const Message = require("../message/message.model");

const getChats = async (req, res) => {
  const userId = req.user._id;
  const chats = await Chat.find({ participants: userId })
    .populate("participants", "_id username")
    .populate({
      path: "lastMessage",
      select: "sender content createdAt",
      populate: {
        path: "sender",
        select: "username",
      },
    })
    .sort({ updatedAt: -1 });

  return res.json({ chats });
};

const getChatMessages = async (req, res) => {
  const { chatId } = req.params;

  let { page = 1, limit = 10 } = req.query;

  page = parseInt(page);
  limit = parseInt(limit);

  const messages = await Message.find({ chatId })
    .populate("sender", "_id username")
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();

  const hasPreviousMessages = messages.length === limit ? true : false;

  res.json({ messages, hasPreviousMessages, page, limit });
};

const createChat = async (req, res) => {
  const userId = req.user._id;
  const { receiverId } = req.body;

  if (!receiverId) {
    return res.status(400).json({ message: "Receiver required!" });
  }

  // Find if these 2 users have already existing chat or not
  let chat = await Chat.findOne({
    participants: {
      $all: [userId, receiverId],
      $size: 2,
    },
  });

  if (!chat) {
    chat = new Chat({
      participants: [userId, receiverId],
    });
    await chat.save();
  }

  res.status(201).json(chat);
};

// we don't need this function as we have handled this using sockets
const sendMessages = async (req, res) => {
  const userId = req.user._id;
  const { content, chatId } = req.body;

  if (!content) {
    return res
      .status(400)
      .json({ message: "Content(message-text) is required!" });
  }

  const chat = await Chat.findById(chatId);

  if (!chat || !chat.participants.includes(userId)) {
    return res.status(403).json({ message: "Access denied!" });
  }

  const newMessage = new Message({
    chatId: chat._id,
    sender: userId,
    content,
  });

  await newMessage.save();

  chat.lastMessage = newMessage._id;
  await chat.save();

  const populateMessage = await Message.findById(newMessage._id).populate(
    "sender",
    "_id username",
  );

  return res.status(201).json({ newMessage: populateMessage });
};

const createGroup = async (req, res) => {
  const userId = req.user._id;
  const { participants, groupName } = req.body;

  if (!participants) {
    return res.status(400).json({ message: "Participants are required!" });
  }

  const chat = new Chat({
    participants: [...participants, userId],
    isGroup: true,
    groupName: groupName,
    admins: [userId],
  });
  await chat.save();

  res.status(201).json(chat);
};

module.exports = {
  getChats,
  getChatMessages,
  createChat,
  sendMessages,
  createGroup,
};
