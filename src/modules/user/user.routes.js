const express = require("express");
const authMiddleware = require("../../middlewares/auth");
const router = express.Router();
const userController = require("./user.controller");

router.post("/", userController.registerUser);

router.post("/login", userController.loginUser);

router.post("/refresh", userController.refresh);

router.post("/logout", userController.logoutUser);

router.get("/", authMiddleware, userController.getUser);

router.post("/request-reset-password", userController.requestResetPassword);

router.post("/reset-password", userController.resetPassword);

router.post("/:userId/follow", authMiddleware, userController.followUser);

router.post(
  "/reject-request/:requesterId",
  authMiddleware,
  userController.rejectFollowRequest,
);

router.post(
  "/accept-request/:requesterId",
  authMiddleware,
  userController.acceptFollowRequest,
);

router.get(
  "/:userId/followers",
  authMiddleware,
  userController.getOtherUserFollowersList,
);

router.get(
  "/:userId/following",
  authMiddleware,
  userController.getOtherUserFollowingList,
);

router.post("/:userId/unfollow", authMiddleware, userController.unfollowUser);

module.exports = router;
