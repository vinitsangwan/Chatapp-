import mongoose from 'mongoose';

const reactionSchema = new mongoose.Schema(
  {
    emoji: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    chat: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, trim: true, default: '' },
    messageType: {
      type: String,
      enum: ['text', 'system', 'attachment'],
      default: 'text',
    },
    attachment: {
      name: { type: String },
      mimeType: { type: String },
      size: { type: Number },
      dataUrl: { type: String },
    },
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
    deliveredTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    reactions: [reactionSchema],
    deletedForAll: { type: Boolean, default: false },
    clientTempId: { type: String, default: null },
  },
  { timestamps: true }
);

messageSchema.index({ chat: 1, createdAt: 1 });
messageSchema.index({ sender: 1, clientTempId: 1 }, { sparse: true });

export const MessageModel = mongoose.models.Message || mongoose.model('Message', messageSchema);
