import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { ROLES } from "../../config/eventRules.js";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: 120
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: [true, "Password is required"],
      select: false
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      required: true
    },
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      default: null,
      validate: {
        validator(value) {
          if (this.role === ROLES.ADMIN) {
            return value === null || value === undefined;
          }
          return true;
        },
        message: "Admins must not have a schoolId."
      }
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      }
    }
  }
);

userSchema.index({ role: 1, schoolId: 1 });

userSchema.pre("save", async function hashPasswordIfNeeded(next) {
  if (!this.isModified("passwordHash")) {
    return next();
  }
  if (/^\$2[aby]\$\d{2}\$/.test(this.passwordHash)) {
    return next();
  }
  this.passwordHash = await bcrypt.hash(this.passwordHash, 10);
  return next();
});

userSchema.methods.comparePassword = function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

export const User = mongoose.model("User", userSchema);
