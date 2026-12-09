const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');

const { openDatabase } = require('../src/db/connection');
const { runMigrations } = require('../src/db/migrate');
const {
  SAMPLE_EQUIPMENT,
  seedDatabase,
  seedOnceIfNeeded,
} = require('../src/db/seed');
const { createApp } = require('../src/app');

function createTestContext(dbPath = ':memory:') {
  const db = openDatabase(dbPath);
  runMigrations(db);
  const app = createApp({ db, corsOrigin: '*' });
  return { db, app };
}

describe('Equipment Tracker REST API', () => {
  let db;
  let app;

  beforeEach(() => {
    const ctx = createTestContext();
    db = ctx.db;
    app = ctx.app;
  });

  afterEach(() => {
    if (db) {
      db.close();
    }
  });

  describe('Create & Read', () => {
    it('creates an equipment record with auto-generated id and created_at, and retrieves it', async () => {
      const payload = {
        name: '  Keysight Bench Power Supply  ',
        serial_number: '  KS-PS-1001  ',
        category: 'Electrical',
        status: 'Active',
        location: '  Lab B - Rack 1  ',
      };

      const createRes = await request(app).post('/equipment').send(payload);
      assert.equal(createRes.status, 201);
      assert.equal(createRes.headers['access-control-allow-origin'], '*');
      assert.ok(createRes.body.id);
      assert.equal(createRes.body.name, 'Keysight Bench Power Supply');
      assert.equal(createRes.body.serial_number, 'KS-PS-1001');
      assert.equal(createRes.body.category, 'Electrical');
      assert.equal(createRes.body.status, 'Active');
      assert.equal(createRes.body.location, 'Lab B - Rack 1');
      assert.ok(!Number.isNaN(Date.parse(createRes.body.created_at)));

      const listRes = await request(app).get('/equipment');
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.length, 1);
      assert.equal(listRes.body[0].id, createRes.body.id);

      const getOneRes = await request(app).get(
        `/equipment/${createRes.body.id}`
      );
      assert.equal(getOneRes.status, 200);
      assert.deepEqual(getOneRes.body, createRes.body);
    });

    it('accepts a name of exactly 100 characters', async () => {
      const exactName = 'A'.repeat(100);
      const res = await request(app).post('/equipment').send({
        name: exactName,
        serial_number: 'SN-100-CHARS',
        category: 'Other',
        status: 'Inactive',
        location: 'Room 101',
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.name, exactName);
    });

    it('returns health check ok', async () => {
      const res = await request(app).get('/health');
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { status: 'ok' });
    });
  });

  describe('Input Validation', () => {
    it('rejects missing required fields and whitespace-only values with 400', async () => {
      const res = await request(app).post('/equipment').send({
        name: '   ',
        serial_number: '',
        category: 'Electrical',
        status: 'Active',
      });

      assert.equal(res.status, 400);
      assert.equal(res.body.error, 'Validation failed');
      assert.ok(Array.isArray(res.body.details));
      assert.ok(res.body.details.length >= 3);
    });

    it('rejects name longer than 100 characters with 400', async () => {
      const res = await request(app)
        .post('/equipment')
        .send({
          name: 'X'.repeat(101),
          serial_number: 'SN-LONG-NAME',
          category: 'Mechanical',
          status: 'Active',
          location: 'Bay 2',
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.error, 'Validation failed');
      assert.ok(res.body.details.some((d) => d.includes('100')));
    });

    it('rejects invalid category and status enums with 400', async () => {
      const res = await request(app).post('/equipment').send({
        name: 'Test Device',
        serial_number: 'SN-ENUM-1',
        category: 'Hydraulic',
        status: 'Broken',
        location: 'Bay 3',
      });

      assert.equal(res.status, 400);
      assert.equal(res.body.error, 'Validation failed');
      assert.equal(res.body.details.length, 2);
    });

    it('returns 400 JSON error without stack trace for malformed JSON', async () => {
      const res = await request(app)
        .post('/equipment')
        .set('Content-Type', 'application/json')
        .send('{"name": "broken json"');

      assert.equal(res.status, 400);
      assert.deepEqual(res.body, { error: 'Invalid JSON payload' });
    });

    it('validates partial PATCH updates and keeps id and created_at unchanged', async () => {
      const created = await request(app).post('/equipment').send({
        name: 'Drill Press',
        serial_number: 'SN-DP-01',
        category: 'Mechanical',
        status: 'Active',
        location: 'Shop Floor',
      });

      const badPatch = await request(app)
        .patch(`/equipment/${created.body.id}`)
        .send({ status: 'Retired' });
      assert.equal(badPatch.status, 400);

      const emptyPatch = await request(app)
        .patch(`/equipment/${created.body.id}`)
        .send({});
      assert.equal(emptyPatch.status, 400);

      const validPatch = await request(app)
        .patch(`/equipment/${created.body.id}`)
        .send({
          id: 'attempted-override-id',
          created_at: '1999-01-01T00:00:00.000Z',
          status: 'Under Maintenance',
          location: 'Maintenance Bay',
        });

      assert.equal(validPatch.status, 200);
      assert.equal(validPatch.body.id, created.body.id);
      assert.equal(validPatch.body.created_at, created.body.created_at);
      assert.equal(validPatch.body.status, 'Under Maintenance');
      assert.equal(validPatch.body.location, 'Maintenance Bay');
      assert.equal(validPatch.body.name, 'Drill Press');
    });
  });

  describe('Case-insensitive Unique Serial Numbers', () => {
    it('returns 409 when creating a duplicate serial_number regardless of case', async () => {
      const first = await request(app).post('/equipment').send({
        name: 'Oscilloscope',
        serial_number: 'SN-Alpha-01',
        category: 'Electrical',
        status: 'Active',
        location: 'Lab 1',
      });
      assert.equal(first.status, 201);

      const dupExact = await request(app).post('/equipment').send({
        name: 'Another Oscilloscope',
        serial_number: 'SN-Alpha-01',
        category: 'Electrical',
        status: 'Active',
        location: 'Lab 2',
      });
      assert.equal(dupExact.status, 409);

      const dupCase = await request(app).post('/equipment').send({
        name: 'Another Oscilloscope',
        serial_number: 'sn-alpha-01',
        category: 'Electrical',
        status: 'Inactive',
        location: 'Lab 3',
      });
      assert.equal(dupCase.status, 409);
      assert.ok(dupCase.body.error);
    });

    it('returns 409 on PATCH if serial_number collides case-insensitively with another record, but allows updating own case', async () => {
      const first = await request(app).post('/equipment').send({
        name: 'Meter One',
        serial_number: 'SN-M1',
        category: 'Electrical',
        status: 'Active',
        location: 'Lab 1',
      });
      const second = await request(app).post('/equipment').send({
        name: 'Meter Two',
        serial_number: 'SN-M2',
        category: 'Electrical',
        status: 'Active',
        location: 'Lab 2',
      });

      const conflictPatch = await request(app)
        .patch(`/equipment/${second.body.id}`)
        .send({ serial_number: 'sn-m1' });
      assert.equal(conflictPatch.status, 409);

      const selfCasePatch = await request(app)
        .patch(`/equipment/${first.body.id}`)
        .send({ serial_number: 'sn-m1' });
      assert.equal(selfCasePatch.status, 200);
      assert.equal(selfCasePatch.body.serial_number, 'sn-m1');
    });
  });

  describe('Combined Search and Status Filtering', () => {
    beforeEach(async () => {
      const records = [
        {
          name: 'Fluke Multimeter',
          serial_number: 'EL-100',
          category: 'Electrical',
          status: 'Active',
          location: 'Bench 1',
        },
        {
          name: 'Fluke Thermal Imager',
          serial_number: 'OT-200',
          category: 'Other',
          status: 'Under Maintenance',
          location: 'Bench 2',
        },
        {
          name: 'Air Compressor',
          serial_number: 'FLUKE-999',
          category: 'Mechanical',
          status: 'Active',
          location: 'Bay 1',
        },
        {
          name: 'Torque Wrench',
          serial_number: 'MC-300',
          category: 'Mechanical',
          status: 'Inactive',
          location: 'Rack 4',
        },
      ];

      for (const rec of records) {
        const res = await request(app).post('/equipment').send(rec);
        assert.equal(res.status, 201);
      }
    });

    it('filters by search across name and serial_number case-insensitively', async () => {
      const res = await request(app).get('/equipment?search=fluke');
      assert.equal(res.status, 200);
      assert.equal(res.body.length, 3);
    });

    it('filters by exact status', async () => {
      const res = await request(app).get('/equipment?status=Under Maintenance');
      assert.equal(res.status, 200);
      assert.equal(res.body.length, 1);
      assert.equal(res.body[0].serial_number, 'OT-200');
    });

    it('combines search and status filters cleanly', async () => {
      const res = await request(app).get(
        '/equipment?search=fluke&status=Active'
      );
      assert.equal(res.status, 200);
      assert.equal(res.body.length, 2);
      const serials = res.body.map((r) => r.serial_number).sort();
      assert.deepEqual(serials, ['EL-100', 'FLUKE-999']);
    });

    it('escapes SQL LIKE wildcard characters in search', async () => {
      const res = await request(app).get('/equipment?search=%');
      assert.equal(res.status, 200);
      assert.equal(res.body.length, 0);
    });
  });

  describe('Missing Records (404) & Delete', () => {
    it('returns 404 JSON error for missing IDs on GET, PATCH, and DELETE', async () => {
      const missingId = '00000000-0000-0000-0000-000000000000';

      const getRes = await request(app).get(`/equipment/${missingId}`);
      assert.equal(getRes.status, 404);
      assert.deepEqual(getRes.body, { error: 'Equipment not found' });

      const patchRes = await request(app)
        .patch(`/equipment/${missingId}`)
        .send({ name: 'New Name' });
      assert.equal(patchRes.status, 404);
      assert.deepEqual(patchRes.body, { error: 'Equipment not found' });

      const delRes = await request(app).delete(`/equipment/${missingId}`);
      assert.equal(delRes.status, 404);
      assert.deepEqual(delRes.body, { error: 'Equipment not found' });
    });

    it('deletes an existing record and returns 404 on subsequent lookup', async () => {
      const created = await request(app).post('/equipment').send({
        name: 'Soldering Station',
        serial_number: 'SN-SOL-01',
        category: 'Electrical',
        status: 'Active',
        location: 'Bench 3',
      });

      const delRes = await request(app).delete(
        `/equipment/${created.body.id}`
      );
      assert.equal(delRes.status, 200);
      assert.equal(delRes.body.id, created.body.id);

      const getRes = await request(app).get(`/equipment/${created.body.id}`);
      assert.equal(getRes.status, 404);
    });
  });

  describe('Idempotent Seeding & Persistence Across Restarts', () => {
    it('persists creates, updates, and deletions across database reopen without re-seeding deleted samples', async () => {
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eq-tracker-'));
      const dbFile = path.join(tempDir, 'equipment.sqlite');

      let sessionDb;
      try {
        // First server lifecycle
        sessionDb = openDatabase(dbFile);
        runMigrations(sessionDb);
        const firstSeedCount = seedOnceIfNeeded(sessionDb);
        assert.equal(firstSeedCount, SAMPLE_EQUIPMENT.length);

        // Running seedDatabase manually again must remain idempotent
        const repeatSeedCount = seedDatabase(sessionDb);
        assert.equal(repeatSeedCount, 0);

        let sessionApp = createApp({ db: sessionDb });

        const created = await request(sessionApp).post('/equipment').send({
          name: 'Persistent Generator',
          serial_number: 'SN-GEN-900',
          category: 'Electrical',
          status: 'Active',
          location: 'Building C',
        });
        assert.equal(created.status, 201);

        const patched = await request(sessionApp)
          .patch(`/equipment/${SAMPLE_EQUIPMENT[0].id}`)
          .send({ status: 'Inactive' });
        assert.equal(patched.status, 200);

        const deleted = await request(sessionApp).delete(
          `/equipment/${SAMPLE_EQUIPMENT[1].id}`
        );
        assert.equal(deleted.status, 200);

        sessionDb.close();

        // Simulate server restart with same SQLite file
        sessionDb = openDatabase(dbFile);
        runMigrations(sessionDb);
        const secondStartSeedCount = seedOnceIfNeeded(sessionDb);
        assert.equal(secondStartSeedCount, 0);
        sessionApp = createApp({ db: sessionDb });

        const listRes = await request(sessionApp).get('/equipment');
        assert.equal(listRes.status, 200);
        assert.equal(listRes.body.length, SAMPLE_EQUIPMENT.length); // 6 - 1 deleted + 1 created

        const persistedCreated = await request(sessionApp).get(
          `/equipment/${created.body.id}`
        );
        assert.equal(persistedCreated.status, 200);
        assert.equal(persistedCreated.body.name, 'Persistent Generator');

        const persistedUpdated = await request(sessionApp).get(
          `/equipment/${SAMPLE_EQUIPMENT[0].id}`
        );
        assert.equal(persistedUpdated.status, 200);
        assert.equal(persistedUpdated.body.status, 'Inactive');

        const persistedDeleted = await request(sessionApp).get(
          `/equipment/${SAMPLE_EQUIPMENT[1].id}`
        );
        assert.equal(persistedDeleted.status, 404);

        sessionDb.close();
        sessionDb = null;
      } finally {
        if (sessionDb) {
          sessionDb.close();
        }
        fs.rmSync(tempDir, { recursive: true, force: true });
      }
    });
  });

  describe('Opt-in Pagination (page & limit)', () => {
    beforeEach(async () => {
      for (const sample of SAMPLE_EQUIPMENT) {
        const res = await request(app).post('/equipment').send({
          name: sample.name,
          serial_number: sample.serial_number,
          category: sample.category,
          status: sample.status,
          location: sample.location,
        });
        assert.equal(res.status, 201);
      }
    });

    it('returns paginated payload with accurate metadata when page and limit are provided', async () => {
      const page1 = await request(app).get('/equipment?page=1&limit=2');
      assert.equal(page1.status, 200);
      assert.equal(page1.body.data.length, 2);
      assert.deepEqual(page1.body.pagination, {
        page: 1,
        limit: 2,
        total: 6,
        totalPages: 3,
      });

      const page3 = await request(app).get('/equipment?page=3&limit=2');
      assert.equal(page3.status, 200);
      assert.equal(page3.body.data.length, 2);
      assert.deepEqual(page3.body.pagination, {
        page: 3,
        limit: 2,
        total: 6,
        totalPages: 3,
      });

      const idsPage1 = page1.body.data.map((r) => r.id);
      const idsPage3 = page3.body.data.map((r) => r.id);
      assert.equal(
        idsPage1.some((id) => idsPage3.includes(id)),
        false
      );
    });

    it('combines search, status, and pagination filters accurately', async () => {
      // Among SAMPLE_EQUIPMENT, 3 records are 'Active' with serial numbers starting with 'SN-'
      const page1 = await request(app).get(
        '/equipment?search=SN-&status=Active&page=1&limit=2'
      );
      assert.equal(page1.status, 200);
      assert.equal(page1.body.data.length, 2);
      assert.deepEqual(page1.body.pagination, {
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });

      const page2 = await request(app).get(
        '/equipment?search=SN-&status=Active&page=2&limit=2'
      );
      assert.equal(page2.status, 200);
      assert.equal(page2.body.data.length, 1);
      assert.equal(page2.body.data[0].status, 'Active');
      assert.deepEqual(page2.body.pagination, {
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it('returns empty data array with accurate total and totalPages for out-of-range page', async () => {
      const res = await request(app).get('/equipment?page=5&limit=4');
      assert.equal(res.status, 200);
      assert.deepEqual(res.body.data, []);
      assert.deepEqual(res.body.pagination, {
        page: 5,
        limit: 4,
        total: 6,
        totalPages: 2,
      });
    });

    it('returns 400 JSON error for invalid page or limit query parameters', async () => {
      const invalidQueries = [
        '/equipment?page=0&limit=5',
        '/equipment?page=-2&limit=5',
        '/equipment?page=abc&limit=5',
        '/equipment?page=1&limit=0',
        '/equipment?page=1&limit=2.5',
        '/equipment?limit=',
      ];

      for (const url of invalidQueries) {
        const res = await request(app).get(url);
        assert.equal(res.status, 400, `Expected 400 for ${url}`);
        assert.ok(res.body.error);
      }
    });
  });
});
