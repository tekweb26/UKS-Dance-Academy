
import auth from "./auth.js";

export default function studentAuth(req, res, next) {
  return auth(req, res, () => {
    if (req.role !== "student") {
      return res.status(403).json({
        message: "Student access only.",
      });
    }

    next();
  });
}
