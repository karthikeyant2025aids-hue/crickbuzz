import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import { ensureDemoMatchSeeded } from '../../src/services/simulator/simulator.service.js';
import { Match } from '../../src/models/Match.js';
import { User } from '../../src/models/User.js';

let mongod: MongoMemoryServer | null = null;
let server: http.Server;
let baseUrl: string;
let fanToken = '';
let adminToken = '';

const REAL_LIVE_ID = 'real-test-live-match';
const REAL_DONE_ID = 'real-test-done-match';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 20000 } });
  await connectDatabase(mongod.getUri());
  const app = createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}`;

  await ensureDemoMatchSeeded();
  await Match.create([
    {
      matchId: REAL_LIVE_ID,
      provider: 'cricketdata',
      providerMatchId: 'test-live-match',
      sourceType: 'real',
      title: 'Test Team A vs Test Team B, Live Test',
      series: 'Test Series 2026',
      format: 'test',
      oversPerInnings: 90,
      teams: [
        { id: 'real-a', name: 'Test Team A', shortName: 'TTA' },
        { id: 'real-b', name: 'Test Team B', shortName: 'TTB' },
      ],
      venue: 'Test Ground',
      startTime: new Date(),
      status: 'live',
      dataGranularity: 'snapshot_only',
    },
    {
      matchId: REAL_DONE_ID,
      provider: 'cricketdata',
      providerMatchId: 'test-done-match',
      sourceType: 'real',
      title: 'Test Team C vs Test Team D, Completed T20',
      series: 'Test Series 2026',
      format: 't20',
      oversPerInnings: 20,
      teams: [
        { id: 'real-c', name: 'Test Team C', shortName: 'TTC' },
        { id: 'real-d', name: 'Test Team D', shortName: 'TTD' },
      ],
      venue: 'Test Ground 2',
      startTime: new Date(Date.now() - 86_400_000),
      status: 'completed',
      resultText: 'Test Team C won by 12 runs',
      dataGranularity: 'snapshot_only',
    },
  ]);

  const fanRes = await request(baseUrl).post('/api/auth/signup').send({
    name: 'Video Fan',
    email: 'videofan@example.com',
    password: 'Password123',
  });
  fanToken = fanRes.body.token;

  const adminRes = await request(baseUrl).post('/api/auth/signup').send({
    name: 'Video Admin',
    email: 'videoadmin@example.com',
    password: 'Password123',
  });
  await User.updateOne({ email: 'videoadmin@example.com' }, { $set: { role: 'admin' } });
  const adminLogin = await request(baseUrl).post('/api/auth/login').send({
    email: 'videoadmin@example.com',
    password: 'Password123',
  });
  adminToken = adminLogin.body.token;
  expect(adminRes.status).toBe(201);
}, 60_000);

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('Match Videos API Contract & RBAC', () => {
  it('returns empty list for demo match and real matches with no verified videos', async () => {
    const demoRes = await request(baseUrl).get('/api/matches/demo/videos');
    expect(demoRes.status).toBe(200);
    expect(demoRes.body.videos).toEqual([]);
    expect(demoRes.body.providerSupportsVideo).toBe(false);

    const liveRes = await request(baseUrl).get(`/api/matches/${REAL_LIVE_ID}/videos`);
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.videos).toEqual([]);
    expect(liveRes.body.note).toContain('Official video unavailable');

    const missingRes = await request(baseUrl).get('/api/matches/does-not-exist/videos');
    expect(missingRes.status).toBe(404);
  });

  it('enforces admin RBAC and rejects attaching videos to demo or insecure URLs', async () => {
    const fanPost = await request(baseUrl)
      .post(`/api/admin/matches/${REAL_LIVE_ID}/videos`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({
        broadcasterName: 'Official Broadcaster',
        videoType: 'live',
        watchUrl: 'https://broadcaster.example/live',
        embedAuthorized: false,
        regions: ['IN'],
      });
    expect(fanPost.status).toBe(403);

    const demoPost = await request(baseUrl)
      .post('/api/admin/matches/demo/videos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        broadcasterName: 'Official Broadcaster',
        videoType: 'live',
        watchUrl: 'https://broadcaster.example/live',
        embedAuthorized: false,
        regions: ['GLOBAL'],
      });
    expect(demoPost.status).toBe(400);

    const badUrl = await request(baseUrl)
      .post(`/api/admin/matches/${REAL_LIVE_ID}/videos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        broadcasterName: 'Official Broadcaster',
        videoType: 'live',
        watchUrl: 'http://insecure.example/live',
        embedAuthorized: false,
        regions: ['IN'],
      });
    expect(badUrl.status).toBe(400);
  });

  it('stores, sorts, region-filters, hides unverified videos, and deletes admin video records', async () => {
    const liveVid = await request(baseUrl)
      .post(`/api/admin/matches/${REAL_LIVE_ID}/videos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        broadcasterName: 'Example TV',
        title: 'Live Broadcast',
        videoType: 'live',
        watchUrl: 'https://exampletv.example/watch/live',
        embedAuthorized: false,
        regions: ['IN'],
        subscriptionRequired: true,
        verified: true,
      });
    expect(liveVid.status).toBe(201);

    // Unverified record must NOT be returned publicly
    await request(baseUrl)
      .post(`/api/admin/matches/${REAL_LIVE_ID}/videos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        broadcasterName: 'Pending TV',
        videoType: 'highlights',
        watchUrl: 'https://pending.example/highlights',
        embedAuthorized: false,
        regions: ['GLOBAL'],
        verified: false,
      });

    // Completed match: highlights + full_replay added out of order -> must return full_replay first
    await request(baseUrl)
      .post(`/api/admin/matches/${REAL_DONE_ID}/videos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        broadcasterName: 'Example Highlights',
        videoType: 'highlights',
        watchUrl: 'https://example.example/highlights',
        embedAuthorized: false,
        regions: ['GLOBAL'],
        verified: true,
      });
    await request(baseUrl)
      .post(`/api/admin/matches/${REAL_DONE_ID}/videos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        broadcasterName: 'Example Replay',
        videoType: 'full_replay',
        watchUrl: 'https://example.example/replay',
        embedUrl: 'https://example.example/embed/replay',
        embedAuthorized: true,
        regions: ['IN'],
        verified: true,
      });

    // Region IN sees live video; region US does not
    const inRes = await request(baseUrl).get(`/api/matches/${REAL_LIVE_ID}/videos?region=IN`);
    expect(inRes.body.videos).toHaveLength(1);
    expect(inRes.body.videos[0].broadcasterName).toBe('Example TV');

    const usRes = await request(baseUrl).get(`/api/matches/${REAL_LIVE_ID}/videos?region=US`);
    expect(usRes.body.videos).toEqual([]);

    // Completed match returns full_replay before highlights
    const doneRes = await request(baseUrl).get(`/api/matches/${REAL_DONE_ID}/videos`);
    expect(doneRes.body.videos.map((v: { videoType: string }) => v.videoType)).toEqual([
      'full_replay',
      'highlights',
    ]);
    expect(doneRes.body.videos[0].embedAuthorized).toBe(true);
    expect(doneRes.body.videos[0].embedUrl).toBe('https://example.example/embed/replay');

    // Delete works
    const delRes = await request(baseUrl)
      .delete(`/api/admin/matches/${REAL_LIVE_ID}/videos/${liveVid.body.video.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);

    const afterDel = await request(baseUrl).get(`/api/matches/${REAL_LIVE_ID}/videos`);
    expect(afterDel.body.videos).toEqual([]);
  });
});
