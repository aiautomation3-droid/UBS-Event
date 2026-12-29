import mongoose from "mongoose";
import {
  ATTENDANCE_VALUES,
  GENDERS,
  MAX_YOB,
  MIN_YOB,
  NAME_CHANGE_SEVERITIES,
  STUDENT_STATUSES
} from "../../config/eventRules.js";

const docVerificationSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["matched", "mismatch", "unreadable"],
      required: true
    },
    extractedName: { type: String, default: "", trim: true },
    nameSimilarity: { type: Number, default: 0 },
    mismatchReason: { type: String, default: "", trim: true },
    checkedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    fileName: { type: String, required: true, trim: true },
    storedPath: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    detectedYob: { type: Number, default: null },
    verification: { type: docVerificationSchema, default: null },
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const studentSchema = new mongoose.Schema(
  {
    uid: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      required: true,
      index: true
    },
    studentId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },
    originalStudentId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    seqNum: {
      type: Number,
      required: true,
      min: 1
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140
    },
    firstName: {
      type: String,
      default: "",
      trim: true,
      maxlength: 80
    },
    lastName: {
      type: String,
      default: "",
      trim: true,
      maxlength: 80
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140
    },
    csvCategory: {
      type: String,
      default: "",
      uppercase: true,
      trim: true
    },
    nation: {
      type: String,
      default: "IND",
      uppercase: true,
      trim: true
    },
    eventCode: {
      type: String,
      default: "AKC",
      uppercase: true,
      trim: true
    },
    gender: {
      type: String,
      enum: GENDERS,
      required: true
    },
    yob: {
      type: Number,
      required: true,
      min: MIN_YOB,
      max: MAX_YOB
    },
    originalYob: {
      type: Number,
      required: true,
      min: MIN_YOB,
      max: MAX_YOB
    },
    isWalkIn: {
      type: Boolean,
      default: false
    },
    attendance: {
      type: String,
      enum: ATTENDANCE_VALUES,
      default: "Present"
    },
    status: {
      type: String,
      enum: STUDENT_STATUSES,
      default: "pending"
    },
    absentReason: {
      type: String,
      default: "",
      trim: true,
      maxlength: 200
    },
    absentNotes: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500
    },
    rejectReason: {
      type: String,
      default: "",
      trim: true,
      maxlength: 200
    },
    rejectNotes: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500
    },
    aadhaarDoc: {
      type: documentSchema,
      default: null
    },
    idCardDoc: {
      type: documentSchema,
      default: null
    },
    nameChangeSeverity: {
      type: String,
      enum: NAME_CHANGE_SEVERITIES,
      default: "none"
    },
    nameSimilarity: {
      type: Number,
      default: 100,
      min: 0,
      max: 100
    },
    nameChangeResolved: {
      type: Boolean,
      default: false
    },
    isReplaced: {
      type: Boolean,
      default: false
    },
    replacementReason: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300
    },
    replacedAt: {
      type: Date,
      default: null
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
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

studentSchema.index({ schoolId: 1, status: 1 });
studentSchema.index({ nameChangeSeverity: 1, nameChangeResolved: 1 });
studentSchema.index({ gender: 1, yob: 1 });
studentSchema.index({ status: 1, createdAt: -1 });

export const Student = mongoose.model("Student", studentSchema);
