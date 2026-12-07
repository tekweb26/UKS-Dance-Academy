import auth from "./auth.js";

export default function adminAuth(req, res, next) {
  return auth(req, res, () => {
    if (req.role !== "admin") {
      return res.status(403).json({
        message: "Admin access only.",
      });
    }

    return next();
  });
}