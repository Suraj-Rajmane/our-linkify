const express = require("express");
const authMiddleware = require("../../middlewares/auth");
const postUpload = require("../../config/multer-upload");

const router = express.Router();
const postController = require("./post.controller");

router.post(
  "/",
  authMiddleware,
  postUpload.array("media", 10),
  postController.createPost,
);

router.get("/myposts", authMiddleware, postController.getMyPosts);

router.get("/following", authMiddleware, postController.getFollowingposts);

router.delete("/:postId", authMiddleware, postController.deletePost);

router.patch("/:postId/like", authMiddleware, postController.likeDislikePost);

router.post("/:postId/comments", authMiddleware, postController.addComment);

router.post(
  "/:postId/comments/:commentId/replies",
  authMiddleware,
  postController.addCommentReply,
);

router.delete(
  "/:postId/comments/:commentId",
  authMiddleware,
  postController.deleteComment,
);

module.exports = router;
