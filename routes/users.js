const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const User = require("../models/users");
const authMiddleware = require("../middlewares/auth");
const sendEmail = require("../config/amazon-ses");
const router = express.Router();

router.post("/", async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res
      .status(400)
      .json({ message: "Missing required fields", success: false });
  }

  const user = await User.findOne({
    $or: [{ username: username }, { email: email }],
  });

  if (user) {
    return res.status(400).json({
      message:
        user.username === username
          ? "Username is already taken!"
          : "Email is already registered!",
      success: false,
    });
  }

  const hashedPass = await bcrypt.hash(password, 10);

  const newUser = new User({
    username,
    email,
    password: hashedPass,
  });

  await newUser.save();

  const { accessToken, refreshToken } = generateTokens({
    _id: newUser._id,
    username: newUser.username,
  });

  const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);

  newUser.refreshToken = hashedRefreshToken;

  await newUser.save();

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: false, // for production, secure: true
    sameSite: "none",
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  });

  return res.status(201).json(accessToken);
});

router.post("/login", async (req, res) => {
  const { username, password } = req.body;

  if (!username && !password) {
    return res.status(400).json({
      success: false,
      message: "Please provide username and password!",
    });
  }

  const user = await User.findOne({ username: username });

  if (!user) {
    res.status(401).json({ message: "Invalid credentials!" });
  }

  const validPassword = await bcrypt.compare(password, user.password);

  if (!validPassword) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid credentials!" });
  }

  const { accessToken, refreshToken } = generateTokens({
    _id: user._id,
    username: user.username,
  });

  const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);

  user.refreshToken = hashedRefreshToken;

  await user.save();

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: false, // for production, secure: true
    sameSite: "none",
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days in milliseconds
  });

  return res.json(accessToken);
});

const generateTokens = (data) => {
  const accessToken = jwt.sign(data, process.env.ACCESS_TOKEN_KEY, {
    expiresIn: "1d", // change this to 3h in production
  });

  const refreshToken = jwt.sign(
    { _id: data._id },
    process.env.REFRESH_TOKEN_KEY,
    {
      expiresIn: "30d",
    },
  );

  return {
    accessToken,
    refreshToken,
  };
};

router.post("/refresh", async (req, res) => {
  const userRefreshToken = req.cookies.refreshToken;

  if (!userRefreshToken) {
    res.status(401).json({ message: "No refresh token provided!" });
  }

  let decodedUser;
  try {
    decodedUser = jwt.verify(userRefreshToken, process.env.REFRESH_TOKEN_KEY);
  } catch (error) {
    res.status(403).json({ message: "Invalid refresh token!" });
  }

  const user = await User.findById(decodedUser._id);

  if (!user) {
    res.status(404).json({ message: "User not found!" });
  }

  const isValid = await bcrypt.compare(userRefreshToken, user.refreshToken);

  if (!isValid) {
    res.status(401).json({ message: "Invalid refresh token!" });
  }

  const { accessToken, refreshToken } = generateTokens({
    _id: decodedUser._id,
    username: user.username,
  });

  const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);
  user.refreshToken = hashedRefreshToken;
  await user.save();

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: false, // for production, secure: true
    sameSite: "none",
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days in milliseconds
  });

  res.json(accessToken);
});

router.post("/logout", async (req, res) => {
  const userRefreshToken = req.cookies.refreshToken;

  if (!userRefreshToken) {
    res.status(401).json({ message: "No refresh token provided!" });
  }

  let decodedUser;
  try {
    decodedUser = jwt.verify(userRefreshToken, process.env.REFRESH_TOKEN_KEY);
  } catch (error) {
    res.status(403).json({ message: "Invalid refresh token!" });
  }

  const user = await User.findById(decodedUser._id);

  if (!user) {
    res.status(404).json({ message: "User not found!" });
  }

  user.refreshToken = null;
  await user.save();

  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: false, // for production, secure: true
    sameSite: "none",
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days in milliseconds
  });

  res.json({ message: "User logged out successfully!" });
});

router.get("/", authMiddleware, async (req, res) => {
  const user = await User.findById(req.user._id).select("-password");

  if (!user) {
    res.status(404).json({ success: false, message: "User not found!" });
  }

  res.json(user);
});

router.post("/request-reset-password", async (req, res) => {
  const { email } = req.body;

  let user = await User.findOne({ email: email });

  if (!user) {
    res
      .status(404)
      .json({ success: false, message: "This email is not registered!" });
  }

  const resetToken = jwt.sign({ _id: user._id }, process.env.ACCESS_TOKEN_KEY);

  user.resetToken = resetToken;
  user.resetTokenExpires = Date.now() + 60 * 60 * 1000; // 1 hr

  await user.save();
  // Send email with this token
  const subject = "Password Reset Request for your linkify account";
  const text = `Click this link to reset your password: https://ourlinkify.com/reset-password?resetToken=${resetToken}`;
  sendEmail(user.email, subject, text);

  return res.json({ message: "Password reset link sent to email", resetToken });
});

router.post("/reset-password", async (req, res) => {
  const { resetToken, newPassword } = req.body;

  // Step 1 - Verify the token
  const decodedUser = jwt.verify(resetToken, process.env.ACCESS_TOKEN_KEY);

  let user = await User.findById(decodedUser._id);

  if (
    !user ||
    user.resetToken !== resetToken ||
    user.resetTokenExpires <= Date.now()
  ) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid or expired token!" });
  }

  // Step 2 - If token is verified then update the password
  const hashedPassword = await bcrypt.hash(newPassword, 10);
  user.password = hashedPassword;
  user.resetToken = null;
  user.resetTokenExpires = null;

  await user.save();

  return res.json({ message: "Password reset successfully!" });
});

router.post("/:userId/follow", authMiddleware, async (req, res) => {
  const userId = req.params.userId;
  const currentUserId = req.user._id;

  if (userId === currentUserId) {
    return res.status(400).json({ message: "You can't follow yourself!" });
  }

  const userToFollow = await User.findById(userId);

  if (!userToFollow) {
    return res.status(404).json({ message: "User not found!" });
  }

  const currentUser = await User.findById(currentUserId);

  if (!currentUser) {
    return res.status(404).json({ message: "User not found!" });
  }

  if (userToFollow.isPrivate) {
    if (userToFollow.followRequests.includes(currentUserId)) {
      return res.status(400).json({ message: "Follow request already sent!" });
    } else {
      userToFollow.followRequests.push(currentUserId);
      await userToFollow.save();
      return res.json({ message: "Follow request sent!" });
    }
  } else {
    // Logic for public account
    if (userToFollow.followers.includes(currentUserId)) {
      return res.status(400).json({ message: "Already following the user!" });
    } else {
      userToFollow.followers.push(currentUserId);
      currentUser.following.push(userId);
      await userToFollow.save();
      await currentUser.save();
      return res.json({ message: "User followed successfully!" });
    }
  }
});

router.post(
  "/reject-request/:requesterId",
  authMiddleware,
  async (req, res) => {
    const requesterId = req.params.requesterId;
    const currentUserId = req.user._id;

    if (requesterId === currentUserId) {
      return res.status(400).json({ message: "You can't follow yourself!" });
    }

    const requesterUser = await User.findById(requesterId);

    if (!requesterUser) {
      return res.status(404).json({ message: "User not found!" });
    }

    const currentUser = await User.findById(currentUserId);

    if (!currentUser) {
      return res.status(404).json({ message: "User not found!" });
    }

    if (!currentUser.followRequests.includes(requesterId)) {
      return res.status(400).json({ message: "No follow request found!" });
    }

    const updatedRequests = currentUser.followRequests.filter(
      (id) => id.toString() !== requesterId.toString(),
    );

    currentUser.followRequests = updatedRequests;
    await currentUser.save();

    res.json({ message: "Follow request rejected!" });
  },
);

router.post(
  "/accept-request/:requesterId",
  authMiddleware,
  async (req, res) => {
    const requesterId = req.params.requesterId;
    const currentUserId = req.user._id;

    if (requesterId === currentUserId) {
      return res.status(400).json({ message: "You can't follow yourself!" });
    }

    const requesterUser = await User.findById(requesterId);

    if (!requesterUser) {
      return res.status(404).json({ message: "User not found!" });
    }

    const currentUser = await User.findById(currentUserId);

    if (!currentUser) {
      return res.status(404).json({ message: "User not found!" });
    }

    if (!currentUser.followRequests.includes(requesterId)) {
      return res.status(400).json({ message: "No follow request found!" });
    }

    const updatedRequests = currentUser.followRequests.filter(
      (id) => id.toString() !== requesterId.toString(),
    );

    currentUser.followRequests = updatedRequests;
    currentUser.followers.push(requesterId);
    requesterUser.following.push(currentUserId);

    await currentUser.save();
    await requesterUser.save();

    res.json({ message: "Follow request accepted!" });
  },
);

router.get("/:userId/followers", authMiddleware, async (req, res) => {
  const anotherUserId = req.params.userId;
  const currentUserId = req.user._id;

  const anotherUser = await User.findById(anotherUserId).populate(
    "followers",
    "_id username",
  );

  if (!anotherUser) {
    return res.status(404).json({ message: "User not found!" });
  }

  const currentUser = await User.findById(currentUserId);

  if (!currentUser) {
    return res.status(404).json({ message: "User not found!" });
  }

  if (currentUser.following.includes(anotherUserId) || !anotherUser.isPrivate) {
    return res.json(anotherUser.followers);
  } else {
    return res
      .status(400)
      .json({ message: "Can't get followers list - Account is private!" });
  }
});

router.get("/:userId/following", authMiddleware, async (req, res) => {
  const anotherUserId = req.params.userId;
  const currentUserId = req.user._id;

  const anotherUser = await User.findById(anotherUserId).populate(
    "following",
    "_id username",
  );

  if (!anotherUser) {
    return res.status(404).json({ message: "User not found!" });
  }

  const currentUser = await User.findById(currentUserId);

  if (!currentUser) {
    return res.status(404).json({ message: "User not found!" });
  }

  if (currentUser.following.includes(anotherUserId) || !anotherUser.isPrivate) {
    return res.json(anotherUser.following);
  } else {
    return res
      .status(400)
      .json({ message: "Can't get following list - Account is private!" });
  }
});

router.post("/:userId/unfollow", authMiddleware, async (req, res) => {
  const userId = req.params.userId;
  const currentUserId = req.user._id;

  const userToUnFollow = await User.findById(userId);

  if (!userToUnFollow) {
    return res.status(404).json({ message: "User not found!" });
  }

  const currentUser = await User.findById(currentUserId);

  if (!currentUser) {
    return res.status(404).json({ message: "User not found!" });
  }

  if (!userToUnFollow.followers.includes(currentUserId)) {
    return res
      .status(400)
      .json({ message: "User is not available in the followers" });
  }

  userToUnFollow.followers = userToUnFollow.followers.filter(
    (id) => id.toString() !== currentUserId.toString(),
  );

  currentUser.following = currentUser.following.filter(
    (id) => id.toString() !== userId.toString(),
  );

  await userToUnFollow.save();
  await currentUser.save();

  return res.json({ message: "User unfollowed successfully!" });
});

module.exports = router;
