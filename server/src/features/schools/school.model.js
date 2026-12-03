import mongoose from "mongoose";
import { SPELLING_STATUSES } from "../../config/eventRules.js";

const schoolSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    area: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    spellingStatus: {
      type: String,
      enum: SPELLING_STATUSES,
      default: "unverified"
    },
    correctedName: {
      type: String,
      default: "",
      trim: true,
      maxlength: 200
    },
    spellingNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 400
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    reviewedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      }
    }
  }
);

schoolSchema.index({ spellingStatus: 1 });
schoolSchema.index({ name: 1 });

export const School = mongoose.model("School", schoolSchema);
