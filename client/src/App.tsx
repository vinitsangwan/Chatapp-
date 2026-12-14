import { useEffect, useRef } from 'react';
import { apiRequest } from './services/api';
import { connectSocket, disconnectSocket } from './services/socket';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { hydrateSession } from './store/slices/authSlice';
import {
  applyLatestMessageToChat,
  fetchChats,
  loadCachedChats,
  markChatRead,
  removeChatById,
  setOnlineUsers,
  setTypingStatus,
  updateUserLastSeen,
  upsertChat,
} from './store/slices/chatSlice';
import {
  applyDeliveredReceipt,
  applyReadReceipt,
  flushOutbox,
  loadCachedMessages,
  receiveRealtimeMessage,
  updateRealtimeMessage,
} from './store/slices/messageSlice';
import { setSocketConnected, setStorageMode } from './store/slices/uiSlice';
import type { Chat, Message } from './types/chat';
import { AuthScreen } from './components/AuthScreen';
import { ChatWindow } from './components/ChatWindow';
import { GroupInfoDrawer } from './components/GroupInfoDrawer';
import { NewChatModal } from './components/NewChatModal';
import { NewGroupModal } from './components/NewGroupModal';
import { ProfileDrawer } from './components/ProfileDrawer';
import { Sidebar } from './components/Sidebar';

export function App() {
  const dispatch = useAppDispatch();
  const { token, user } = useAppSelector((s) => s.auth);
  const activeChatId = useAppSelector((s) => s.chats.activeChatId);
  const activeChatIdRef = useRef<string | null>(activeChatId);
  activeChatIdRef.current = activeChatId;
  const {
    theme,
    showNewChatModal,
    showNewGroupModal,
    showGroupInfoDrawer,
    showProfileDrawer,
  } = useAppSelector((s) => s.ui);

  useEffect(() => {
    if (token) {
      dispatch(hydrateSession());
    }
  }, [token, dispatch]);

  useEffect(() => {
    apiRequest<{ storageMode: string }>('/health')
      .then((res) => dispatch(setStorageMode(res.storageMode || 'local-file')))
      .catch(() => {});
  }, [dispatch]);

  useEffect(() => {
    if (!token || !user) {
      disconnectSocket();
      dispatch(setSocketConnected(false));
      return;
    }

    dispatch(loadCachedChats(user._id));
    dispatch(loadCachedMessages(user._id));
    dispatch(fetchChats());

    const socket = connectSocket(token);

    socket.on('connect', () => {
      dispatch(setSocketConnected(true));
      dispatch(flushOutbox());
      dispatch(fetchChats());
    });

    socket.on('disconnect', () => {
      dispatch(setSocketConnected(false));
    });

    socket.on('presence:list', (ids: string[]) => {
      dispatch(setOnlineUsers(ids));
    });

    socket.on('presence:offline', (payload: { userId: string; lastSeen: string }) => {
      dispatch(updateUserLastSeen(payload));
    });

    socket.on('chat:upsert', (chat: Chat) => {
      dispatch(upsertChat({ chat, currentUserId: user._id }));
      socket.emit('chat:join', chat._id);
    });

    socket.on('chat:removed', ({ chatId }: { chatId: string }) => {
      dispatch(removeChatById(chatId));
    });

    socket.on('message:new', (message: Message) => {
      dispatch(receiveRealtimeMessage({ message, currentUserId: user._id }));
      dispatch(applyLatestMessageToChat({ message, currentUserId: user._id }));

      const senderId = message.sender?._id || message.sender?.id;
      if (activeChatIdRef.current === message.chat && senderId !== user._id) {
        dispatch(markChatRead(message.chat));
        socket.emit('chat:read', { chatId: message.chat });
      }
    });

    socket.on('message:updated', (message: Message) => {
      dispatch(updateRealtimeMessage({ message, currentUserId: user._id }));
    });

    socket.on(
      'messages:delivered',
      (payload: { chatId: string; userId: string; messageIds: string[] }) => {
        dispatch(applyDeliveredReceipt(payload));
      }
    );

    socket.on(
      'messages:read',
      (payload: { chatId: string; userId: string; messageIds: string[] }) => {
        dispatch(applyReadReceipt(payload));
      }
    );

    socket.on(
      'typing:update',
      (payload: { chatId: string; userId: string; userName: string; isTyping: boolean }) => {
        dispatch(setTypingStatus(payload));
      }
    );

    return () => {
      disconnectSocket();
    };
  }, [token, user?._id, dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep read receipts synced when switching chats while socket is active
  useEffect(() => {
    if (activeChatId && token) {
      dispatch(markChatRead(activeChatId));
    }
  }, [activeChatId, token, dispatch]);

  if (!token || !user) {
    return (
      <div className={theme === 'dark' ? 'dark' : ''}>
        <AuthScreen />
      </div>
    );
  }

  return (
    <div className={`${theme === 'dark' ? 'dark bg-[#0b141a]' : 'bg-[#eae6df]'} h-screen w-screen`}>
      <div className="h-full w-full max-w-[1600px] mx-auto flex overflow-hidden shadow-2xl">
        <Sidebar />
        <ChatWindow />
      </div>

      {showNewChatModal && <NewChatModal />}
      {showNewGroupModal && <NewGroupModal />}
      {showGroupInfoDrawer && <GroupInfoDrawer />}
      {showProfileDrawer && <ProfileDrawer />}
    </div>
  );
}

export default App;
