const authMiddleware = require("../../middlewares/auth");
const router = require("express").Router();
const chatController = require("./chat.controller");

router.get("/", authMiddleware, chatController.getChats);

router.get("/:chatId/messages", authMiddleware, chatController.getChatMessages);

router.post("/createChat", authMiddleware, chatController.createChat);

router.post("/sendMessages", authMiddleware, chatController.sendMessages);

router.post("/createGroup", authMiddleware, chatController.createGroup);

module.exports = router;
