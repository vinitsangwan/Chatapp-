import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getStore } from '../db/store.js';
import { signToken } from '../middleware/auth.js';

const AVATAR_COLORS = [
  '#00a884',
  '#0088cc',
  '#6b5ce7',
  '#e056fd',
  '#eb4d4b',
  '#f0932b',
  '#22a6b3',
  '#6ab04c',
];

const registerSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email(),
  phone: z.string().trim().max(24).optional().default(''),
  password: z.string().min(6).max(100),
  about: z.string().trim().max(160).optional(),
  avatarColor: z.string().trim().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  about: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(24).optional(),
  avatarColor: z.string().trim().optional(),
});

export async function register(req, res, next) {
  try {
    const parsed = registerSchema.parse(req.body);
    const store = getStore();
    const existing = await store.findUserByEmail(parsed.email);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(parsed.password, 10);
    const color =
      parsed.avatarColor || AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await store.createUser({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      passwordHash,
      about: parsed.about || 'Hey there! I am using ChatApp offline.',
      avatarColor: color,
    });

    const token = signToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.parse(req.body);
    const store = getStore();
    const userWithHash = await store.findUserByEmail(parsed.email, true);
    if (!userWithHash) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(parsed.password, userWithHash.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const updated = await store.updateUser(userWithHash._id, {
      lastSeen: new Date().toISOString(),
    });
    const token = signToken(updated);
    res.json({ token, user: updated });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res) {
  res.json({ user: req.user });
}

export async function updateProfile(req, res, next) {
  try {
    const parsed = updateProfileSchema.parse(req.body);
    const updated = await getStore().updateUser(req.user._id, parsed);
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
}
