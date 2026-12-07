
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Admin from "../models/Admin.js";

export default async function auth(req, res, next) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Please log in to continue.",
      });
    }

    const token = authorization.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!["admin", "student"].includes(decoded.role)) {
      return res.status(401).json({
        message: "Invalid token. Please log in again.",
      });
    }

    let account;

    if (decoded.role === "admin") {
      account = await Admin.findById(decoded.id);
    } else {
      account = await User.findById(decoded.id);
    }

    if (!account) {
      return res.status(401).json({
        message: "Account not found. Please log in again.",
      });
    }

    // Admin must be Active
    if (decoded.role === "admin" && account.status !== "Active") {
      return res.status(403).json({
        message: "Admin account is not active.",
      });
    }

    // Student: फक्त Rejected account block करा.
    // Pending, Active आणि Inactive students login करू शकतात.
    if (
      decoded.role === "student" &&
      account.status === "Rejected"
    ) {
      return res.status(403).json({
        message: "Your account is rejected.",
      });
    }

    req.user = account;
    req.role = decoded.role;

    return next();

  } catch (error) {
    console.error("Authentication error:", error);

    return res.status(401).json({
      message: "Invalid or expired token. Please log in again.",
    });
  }
}
