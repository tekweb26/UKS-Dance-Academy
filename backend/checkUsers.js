
import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "./models/user.js";

dotenv.config();

async function checkUser() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const user = await User.findOne({
      email: "keshav@123",
    }).select("-password");

    if (user) {
      console.log("User found:", user.toObject());
    } else {
      console.log("User not found!");
    }
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

checkUser();
