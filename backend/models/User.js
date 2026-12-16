import mongoose from "mongoose";
 import Counter from "./Counter.js";
 
 const userSchema = new mongoose.Schema(
   {
     id: {
       type: Number,
       unique: true,
       index: true,
     },
 
     name: {
       type: String,
       required: [true, "Name is required"],
       trim: true,
       maxlength: 100,
     },
 
     email: {
       type: String,
       required: [true, "Email is required"],
       unique: true,
       lowercase: true,
       trim: true,
       match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
         "Please enter a valid email address",
       ],
     },
 
     email_verified_at: {
       type: Date,
       default: null,
     },
 
     is_admin: {
       type: Number,
       enum: [0, 1],
       default: 0,
     },
 
     password: {
       type: String,
       required: true,
       select: false,
     },
 
     remember_token: {
       type: String,
       default: null,
       select: false,
     },
 
     status: {
       type: String,
       enum: ["Pending", "Active", "Inactive", "Rejected"],
       default: "Pending",
     },
 
     application_status: {
       type: String,
       enum: [
         "NotSubmitted",
         "Pending",
         "Approved",
         "Rejected",
       ],
       default: "NotSubmitted",
     },
   },
   {
     timestamps: {
       createdAt: "created_at",
       updatedAt: "updated_at",
     },
   }
 );
 
 userSchema.pre("save", async function () {
   if (this.isNew && this.id == null) {
     const counter = await Counter.findOneAndUpdate(
       { _id: "user_id" },
       { $inc: { seq: 1 } },
     { returnDocument: "after", upsert: true }
     );
 
     this.id = counter.seq;
   }
 });
 
const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
 