import { useState } from 'react';
import { Check, CheckCheck, Clock, FileText, Reply, Smile, Trash2 } from 'lucide-react';
import type { Chat, Message } from '../types/chat';
import { formatMessageTime } from '../utils/chatHelpers';

interface MessageBubbleProps {
  message: Message;
  chat: Chat;
  currentUserId: string;
  isDark: boolean;
  onReply: (msg: Message) => void;
  onReact: (messageId: string, emoji: string) => void;
  onDelete: (messageId: string) => void;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '🙏', '🔥'];

export function MessageBubble({
  message,
  chat,
  currentUserId,
  isDark,
  onReply,
  onReact,
  onDelete,
}: MessageBubbleProps) {
  const [showActions, setShowActions] = useState(false);
  const [showReactions, setShowReactions] = useState(false);

  if (message.messageType === 'system') {
    return (
      <div className="flex justify-center my-2">
        <span
          className={`px-3 py-1 rounded-lg text-xs shadow-sm ${
            isDark ? 'bg-[#182229] text-[#8696a0]' : 'bg-white/90 text-[#54656f]'
          }`}
        >
          {message.content}
        </span>
      </div>
    );
  }

  const isOwn = (message.sender?._id || message.sender?.id) === currentUserId;
  const otherParticipants = chat.participants.filter((p) => p._id !== currentUserId);
  const allRead =
    otherParticipants.length > 0 &&
    otherParticipants.every((p) => message.readBy?.includes(p._id));
  const anyDelivered =
    otherParticipants.length > 0 &&
    otherParticipants.some((p) => message.deliveredTo?.includes(p._id));

  // Aggregate reactions by emoji
  const reactionCounts = new Map<string, { count: number; mine: boolean }>();
  for (const r of message.reactions || []) {
    const entry = reactionCounts.get(r.emoji) || { count: 0, mine: false };
    entry.count += 1;
    if (r.user === currentUserId) entry.mine = true;
    reactionCounts.set(r.emoji, entry);
  }

  const isImageAttachment =
    message.attachment?.mimeType?.startsWith('image/') && message.attachment?.dataUrl;

  return (
    <div
      className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} mb-1.5 group`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => {
        setShowActions(false);
        setShowReactions(false);
      }}
    >
      <div className="relative max-w-[78%] sm:max-w-[65%]">
        {/* Hover Action Toolbar */}
        {showActions && !message.deletedForAll && !message.pending && (
          <div
            className={`absolute top-1 z-20 flex items-center gap-1 rounded-full px-1.5 py-0.5 shadow-md border ${
              isOwn ? '-left-24' : '-right-24'
            } ${
              isDark
                ? 'bg-[#233138] border-[#2a3942] text-[#aebac1]'
                : 'bg-white border-gray-200 text-gray-600'
            }`}
          >
            <button
              type="button"
              title="React"
              onClick={() => setShowReactions((v) => !v)}
              className="p-1 hover:text-[#00a884] cursor-pointer"
            >
              <Smile className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Reply"
              onClick={() => onReply(message)}
              className="p-1 hover:text-[#00a884] cursor-pointer"
            >
              <Reply className="w-3.5 h-3.5" />
            </button>
            {isOwn && (
              <button
                type="button"
                title="Delete for everyone"
                onClick={() => onDelete(message._id)}
                className="p-1 hover:text-red-500 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Quick Emoji Picker */}
        {showReactions && (
          <div
            className={`absolute -top-9 z-30 flex items-center gap-1 rounded-full px-2 py-1 shadow-lg border ${
              isOwn ? 'right-0' : 'left-0'
            } ${isDark ? 'bg-[#233138] border-[#2a3942]' : 'bg-white border-gray-200'}`}
          >
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onReact(message._id, emoji);
                  setShowReactions(false);
                }}
                className="text-base hover:scale-125 transition cursor-pointer px-0.5"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {/* Bubble */}
        <div
          className={`rounded-lg px-3 py-1.5 shadow-sm text-sm break-words ${
            isOwn
              ? isDark
                ? 'bg-[#005c4b] text-[#e9edef] rounded-tr-none'
                : 'bg-[#d9fdd3] text-[#111b21] rounded-tr-none'
              : isDark
              ? 'bg-[#202c33] text-[#e9edef] rounded-tl-none'
              : 'bg-white text-[#111b21] rounded-tl-none'
          }`}
        >
          {/* Sender name in group chat */}
          {chat.isGroupChat && !isOwn && (
            <div
              className="text-xs font-semibold mb-0.5"
              style={{ color: message.sender?.avatarColor || '#00a884' }}
            >
              {message.sender?.name}
            </div>
          )}

          {/* Reply quote */}
          {message.replyTo && !message.deletedForAll && (
            <div
              className={`mb-1.5 px-2.5 py-1 rounded border-l-4 border-[#00a884] text-xs ${
                isDark ? 'bg-black/25 text-[#aebac1]' : 'bg-black/5 text-[#54656f]'
              }`}
            >
              <div className="font-semibold text-[#00a884] truncate">
                {message.replyTo.sender?.name || 'User'}
              </div>
              <div className="truncate">{message.replyTo.content || 'Attachment'}</div>
            </div>
          )}

          {/* Attachment */}
          {message.attachment && !message.deletedForAll && (
            <div className="mb-1.5">
              {isImageAttachment ? (
                <img
                  src={message.attachment.dataUrl}
                  alt={message.attachment.name}
                  className="max-h-60 rounded-md object-cover border border-black/10"
                />
              ) : (
                <a
                  href={message.attachment.dataUrl}
                  download={message.attachment.name}
                  className={`flex items-center gap-2 p-2 rounded-md border ${
                    isDark ? 'bg-black/20 border-white/10' : 'bg-black/5 border-black/10'
                  }`}
                >
                  <FileText className="w-5 h-5 text-[#00a884] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{message.attachment.name}</div>
                    <div className="text-[10px] opacity-70">
                      {(message.attachment.size / 1024).toFixed(1)} KB
                    </div>
                  </div>
                </a>
              )}
            </div>
          )}

          {/* Message text */}
          {message.deletedForAll ? (
            <span className="italic opacity-65 text-[13px]">{message.content}</span>
          ) : (
            message.content && <span className="whitespace-pre-wrap">{message.content}</span>
          )}

          {/* Timestamp + WhatsApp Ticks */}
          <span className="inline-flex items-center gap-1 float-right ml-3 mt-1.5 text-[10px] opacity-70 select-none">
            <span>{formatMessageTime(message.createdAt)}</span>
            {isOwn && !message.deletedForAll && (
              <>
                {message.pending ? (
                  <span title="Queued offline — will sync automatically">
                    <Clock className="w-3 h-3" />
                  </span>
                ) : allRead ? (
                  <CheckCheck className="w-3.5 h-3.5 text-[#53bdeb]" />
                ) : anyDelivered ? (
                  <CheckCheck className="w-3.5 h-3.5" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
              </>
            )}
          </span>
          <div className="clear-both" />
        </div>

        {/* Reaction Pills */}
        {reactionCounts.size > 0 && (
          <div className={`flex flex-wrap gap-1 mt-0.5 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            {Array.from(reactionCounts.entries()).map(([emoji, info]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(message._id, emoji)}
                className={`px-1.5 py-0.5 rounded-full text-xs shadow-sm border cursor-pointer ${
                  info.mine
                    ? 'border-[#00a884] bg-[#00a884]/15'
                    : isDark
                    ? 'bg-[#202c33] border-[#2a3942]'
                    : 'bg-white border-gray-200'
                }`}
              >
                {emoji} {info.count > 1 ? info.count : ''}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
