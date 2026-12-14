import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    passwordHash: { type: String, required: true },
    about: { type: String, default: 'Hey there! I am using ChatApp offline.', maxlength: 160 },
    avatarColor: { type: String, default: '#00a884' },
    lastSeen: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

userSchema.index({ name: 'text', email: 'text' });

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
