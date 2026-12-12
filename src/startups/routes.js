const cors = require("cors");
const express = require("express");
const cookieParser = require("cookie-parser");

const logger = require("../config/logger");
const userRoutes = require("../modules/user/user.routes");
const postRoutes = require("../modules/post/posts.routes");
const chatRoutes = require("../modules/chat/chat.routes");

module.exports = function (app) {
  app.use(cors());
  app.use(express.json());
  app.use(cookieParser());

  app.use("/api/user", userRoutes);
  app.use("/api/posts", postRoutes);
  app.use("/api/chats", chatRoutes);

  // Custom Error Handler
  app.use((error, req, res, next) => {
    console.log("Error Middleware is running");
    // log the error in file or in database
    logger.error(error.message, {
      method: req.method,
      path: req.originalUrl,
      stack: error.stack,
    });
    return res.status(500).json({ message: "Internal Server Error!" });
  });
};
