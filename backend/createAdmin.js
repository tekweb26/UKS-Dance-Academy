
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import Admin from "./models/Admin.js";

dotenv.config();

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const name = "UKS Admin";
    const email = "dance.urvashi@gmail.com";
    const password = "London@2013#";

    const existingAdmin = await Admin.findOne({ email });

    if (existingAdmin) {
      console.log("Admin account already exists.");
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await Admin.create({
      name,
      email,
      password: hashedPassword,
      status: "Active",
    });

    console.log("Admin account created successfully!");
  } catch (error) {
    console.error("Admin creation error:", error);
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();
