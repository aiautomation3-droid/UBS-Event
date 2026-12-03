import mongoose from "mongoose";

const idCounterSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
      trim: true
    },
    seq: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    versionKey: false
  }
);

/**
 * Atomically increments and returns the next sequence number for a bucket key.
 */
idCounterSchema.statics.getNextSeq = async function getNextSeq(key) {
  const doc = await this.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  return doc.seq;
};

export const IdCounter = mongoose.model("IdCounter", idCounterSchema);
