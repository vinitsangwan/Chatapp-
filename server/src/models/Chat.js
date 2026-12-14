import mongoose from 'mongoose';

const chatSchema = new mongoose.Schema(
  {
    chatName: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '', maxlength: 240 },
    isGroupChat: { type: Boolean, default: false },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    groupAdmins: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    avatarColor: { type: String, default: '#00a884' },
    latestMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
  },
  { timestamps: true }
);

chatSchema.index({ participants: 1, updatedAt: -1 });

export const ChatModel = mongoose.models.Chat || mongoose.model('Chat', chatSchema);
