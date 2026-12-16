
import mongoose from "mongoose";

const batchScheduleSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true,
      index: true,
    },

    day: {
      type: String,
      enum: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      required: true,
    },

    
    startTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },

    endTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
  },
  { timestamps: true }
);


batchScheduleSchema.index(
  { batch: 1, day: 1 },
  { unique: true }
);

batchScheduleSchema.pre("validate", function () {
  if (this.startTime && this.endTime && this.endTime <= this.startTime) {
    this.invalidate("endTime", "End time must be after start time.");
  }
});

const BatchSchedule =
  mongoose.models.BatchSchedule ||
  mongoose.model("BatchSchedule", batchScheduleSchema);

export default BatchSchedule;
