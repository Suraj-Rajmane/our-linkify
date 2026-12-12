const jwt = require("jsonwebtoken");

const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ success: false, message: "Authorization token required!" });
  }

  const token = authHeader.split(" ")[1];

  let decodedUser;
  try {
    decodedUser = jwt.verify(token, process.env.ACCESS_TOKEN_KEY);
    req.user = decodedUser;
    next();
  } catch (error) {
    console.log(error);
    return res.status(401).json({ success: false, message: "Invalid Token!" });
  }
};

module.exports = authMiddleware;
