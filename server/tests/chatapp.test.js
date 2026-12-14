import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { LocalFileAdapter } from '../src/db/localAdapter.js';
import { setStore } from '../src/db/store.js';
import { ensureSeedData, DEMO_PASSWORD } from '../src/seeds/seedData.js';

let app;
let tempDir;
let store;

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'chatapp-test-'));
  store = new LocalFileAdapter(path.join(tempDir, 'test-db.json'));
  await store.init();
  setStore(store);
  await ensureSeedData({ forceReset: true });
  app = createApp();
});

afterAll(async () => {
  await store.close();
  await fs.rm(tempDir, { recursive: true, force: true });
});

describe('ChatApp Offline MERN API', () => {
  it('reports offlineReady health status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.storageMode).toBe('local-file');
    expect(res.body.offlineReady).toBe(true);
  });

  it('registers a new user, logs in, and updates profile with JWT', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Vikram Mehta',
      email: 'vikram@chatapp.local',
      password: 'Password@123',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeTruthy();
    expect(reg.body.user.email).toBe('vikram@chatapp.local');

    const login = await request(app).post('/api/auth/login').send({
      email: 'vikram@chatapp.local',
      password: 'Password@123',
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.name).toBe('Vikram Mehta');

    const updated = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${login.body.token}`)
      .send({ about: 'Offline LAN ready' });
    expect(updated.status).toBe(200);
    expect(updated.body.user.about).toBe('Offline LAN ready');
  });

  it('supports direct chats, group chats, messages, idempotent offline sync, reactions, read receipts, and deletion', async () => {
    const aaravLogin = await request(app).post('/api/auth/login').send({
      email: 'aarav@chatapp.local',
      password: DEMO_PASSWORD,
    });
    const priyaLogin = await request(app).post('/api/auth/login').send({
      email: 'priya@chatapp.local',
      password: DEMO_PASSWORD,
    });
    const rohanLogin = await request(app).post('/api/auth/login').send({
      email: 'rohan@chatapp.local',
      password: DEMO_PASSWORD,
    });

    const aaravToken = aaravLogin.body.token;
    const priyaId = priyaLogin.body.user._id;
    const rohanId = rohanLogin.body.user._id;

    // Create group chat
    const groupRes = await request(app)
      .post('/api/chats/group')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({
        name: 'LAN Hackathon',
        description: 'Offline sprint chat',
        userIds: [priyaId],
      });
    expect(groupRes.status).toBe(201);
    const groupId = groupRes.body.chat._id;
    expect(groupRes.body.chat.isGroupChat).toBe(true);
    expect(groupRes.body.chat.participants.length).toBe(2);

    // Add member to group
    const addRes = await request(app)
      .post(`/api/chats/group/${groupId}/members`)
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ userId: rohanId });
    expect(addRes.status).toBe(200);
    expect(addRes.body.chat.participants.length).toBe(3);

    // Rename group
    const renameRes = await request(app)
      .patch(`/api/chats/group/${groupId}`)
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ name: 'LAN Hackathon v2' });
    expect(renameRes.status).toBe(200);
    expect(renameRes.body.chat.chatName).toBe('LAN Hackathon v2');

    // Send message with clientTempId and verify deduplication
    const send1 = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({
        chatId: groupId,
        content: 'Testing offline outbox sync!',
        clientTempId: 'temp-12345',
      });
    expect(send1.status).toBe(201);

    const sendDup = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({
        chatId: groupId,
        content: 'Testing offline outbox sync!',
        clientTempId: 'temp-12345',
      });
    expect(sendDup.status).toBe(200);
    expect(sendDup.body.deduplicated).toBe(true);
    expect(sendDup.body.message._id).toBe(send1.body.message._id);

    const msgId = send1.body.message._id;

    // Priya marks chat as read
    const readRes = await request(app)
      .post(`/api/chats/${groupId}/read`)
      .set('Authorization', `Bearer ${priyaLogin.body.token}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.readMessageIds).toContain(msgId);

    // Priya reacts to message
    const reactRes = await request(app)
      .post(`/api/messages/${msgId}/react`)
      .set('Authorization', `Bearer ${priyaLogin.body.token}`)
      .send({ emoji: '🔥' });
    expect(reactRes.status).toBe(200);
    expect(reactRes.body.message.reactions).toHaveLength(1);

    // Aarav deletes message
    const delRes = await request(app)
      .delete(`/api/messages/${msgId}`)
      .set('Authorization', `Bearer ${aaravToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.message.deletedForAll).toBe(true);

    // Remove member
    const remRes = await request(app)
      .delete(`/api/chats/group/${groupId}/members/${rohanId}`)
      .set('Authorization', `Bearer ${aaravToken}`);
    expect(remRes.status).toBe(200);
    expect(remRes.body.chat.participants.length).toBe(2);
  });
});
