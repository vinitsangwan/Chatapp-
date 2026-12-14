import bcrypt from 'bcryptjs';
import { getStore } from '../db/store.js';

export const DEMO_PASSWORD = 'Chat@1234';

export async function ensureSeedData({ forceReset = false } = {}) {
  const store = getStore();

  if (forceReset) {
    await store.reset();
  } else {
    const existingCount = await store.countUsers();
    if (existingCount > 0) {
      return { seeded: false, userCount: existingCount };
    }
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const aarav = await store.createUser({
    name: 'Aarav Sharma',
    email: 'aarav@chatapp.local',
    phone: '+91 98765 11001',
    passwordHash,
    about: 'Building offline-first apps on MERN',
    avatarColor: '#00a884',
  });

  const priya = await store.createUser({
    name: 'Priya Nair',
    email: 'priya@chatapp.local',
    phone: '+91 98765 11002',
    passwordHash,
    about: 'UI/UX & TypeScript enthusiast',
    avatarColor: '#0088cc',
  });

  const rohan = await store.createUser({
    name: 'Rohan Kulkarni',
    email: 'rohan@chatapp.local',
    phone: '+91 98765 11003',
    passwordHash,
    about: 'Backend, JWT & Socket.IO',
    avatarColor: '#6b5ce7',
  });

  const ananya = await store.createUser({
    name: 'Ananya Verma',
    email: 'ananya@chatapp.local',
    phone: '+91 98765 11004',
    passwordHash,
    about: 'Available on local network',
    avatarColor: '#eb4d4b',
  });

  const now = Date.now();
  const minutesAgo = (m) => new Date(now - m * 60_000).toISOString();

  // Direct chat: Aarav <-> Priya
  const dmPriya = await store.createChat({
    isGroupChat: false,
    participants: [aarav._id, priya._id],
    avatarColor: priya.avatarColor,
  });

  const m1 = await store.createMessage({
    chat: dmPriya._id,
    sender: priya._id,
    content: 'Hey Aarav! Are we running the local ChatApp demo completely offline?',
    deliveredTo: [priya._id, aarav._id],
    readBy: [priya._id, aarav._id],
    createdAt: minutesAgo(42),
  });

  await store.createMessage({
    chat: dmPriya._id,
    sender: aarav._id,
    content: 'Yes! MERN + TypeScript + Redux + JWT + Socket.IO, zero internet required.',
    replyTo: m1._id,
    deliveredTo: [aarav._id, priya._id],
    readBy: [aarav._id, priya._id],
    createdAt: minutesAgo(39),
  });

  await store.createMessage({
    chat: dmPriya._id,
    sender: priya._id,
    content: 'Awesome. Open another tab and sign in as me (priya@chatapp.local) to test live messages!',
    deliveredTo: [priya._id, aarav._id],
    readBy: [priya._id],
    createdAt: minutesAgo(12),
  });

  // Direct chat: Aarav <-> Rohan
  const dmRohan = await store.createChat({
    isGroupChat: false,
    participants: [aarav._id, rohan._id],
    avatarColor: rohan.avatarColor,
  });

  await store.createMessage({
    chat: dmRohan._id,
    sender: rohan._id,
    content: 'JWT auth and local persistence are ready. Even if MongoDB is stopped, local storage keeps everything.',
    deliveredTo: [rohan._id, aarav._id],
    readBy: [rohan._id, aarav._id],
    createdAt: minutesAgo(90),
  });

  // Group chat: Offline Engineering Team
  const groupTeam = await store.createChat({
    chatName: 'Offline Engineering Team',
    description: 'Local MERN + Redux + Socket.IO squad',
    isGroupChat: true,
    participants: [aarav._id, priya._id, rohan._id, ananya._id],
    groupAdmins: [aarav._id, priya._id],
    avatarColor: '#008069',
  });

  await store.createMessage({
    chat: groupTeam._id,
    sender: aarav._id,
    messageType: 'system',
    content: 'Aarav Sharma created group "Offline Engineering Team"',
    deliveredTo: [aarav._id, priya._id, rohan._id, ananya._id],
    readBy: [aarav._id, priya._id, rohan._id, ananya._id],
    createdAt: minutesAgo(180),
  });

  await store.createMessage({
    chat: groupTeam._id,
    sender: rohan._id,
    content: 'Welcome team! Group chat, read receipts, emoji reactions, and offline outbox sync are live.',
    deliveredTo: [rohan._id, aarav._id, priya._id],
    readBy: [rohan._id, aarav._id],
    createdAt: minutesAgo(25),
  });

  await store.createMessage({
    chat: groupTeam._id,
    sender: ananya._id,
    content: 'Love the WhatsApp dark/light theme toggle too!',
    deliveredTo: [ananya._id, aarav._id],
    readBy: [ananya._id],
    createdAt: minutesAgo(6),
  });

  return { seeded: true, userCount: 4 };
}
