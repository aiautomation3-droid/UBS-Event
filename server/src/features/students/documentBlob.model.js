import mongoose from "mongoose";

const documentBlobSchema = new mongoose.Schema(
  {
    storedPath: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    data: {
      type: Buffer,
      required: true
    }
  },
  {
    timestamps: true
  }
);

export const DocumentBlob = mongoose.model("DocumentBlob", documentBlobSchema);
