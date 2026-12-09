const crypto = require('crypto');
const express = require('express');
const {
  validateCreateEquipment,
  validateUpdateEquipment,
} = require('../validation/equipmentValidator');

const SELECT_COLUMNS =
  'id, name, serial_number, category, status, location, created_at';

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function parsePositiveIntegerQuery(rawValue, paramName, defaultValue) {
  if (rawValue === undefined) {
    return { value: defaultValue };
  }
  if (typeof rawValue !== 'string') {
    return {
      error: `Query parameter "${paramName}" must be a positive integer`,
    };
  }
  const trimmed = rawValue.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return {
      error: `Query parameter "${paramName}" must be a positive integer`,
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return {
      error: `Query parameter "${paramName}" must be a positive integer`,
    };
  }
  return { value: parsed };
}

function isUniqueConstraintError(err) {
  return (
    err &&
    (err.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
      err.code === 'SQLITE_CONSTRAINT_PRIMARYKEY' ||
      err.code === 'SQLITE_CONSTRAINT')
  );
}

/**
 * Create Express router for /equipment endpoints.
 * @param {import('better-sqlite3').Database} db
 */
function createEquipmentRouter(db) {
  const router = express.Router();

  const getByIdStmt = db.prepare(
    `SELECT ${SELECT_COLUMNS} FROM equipment WHERE id = ?`
  );
  const findBySerialCiStmt = db.prepare(
    'SELECT id FROM equipment WHERE LOWER(serial_number) = LOWER(?)'
  );
  const insertStmt = db.prepare(`
    INSERT INTO equipment (
      id, name, serial_number, category, status, location, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const deleteByIdStmt = db.prepare('DELETE FROM equipment WHERE id = ?');

  // GET /equipment?search=...&status=...(&page=...&limit=...)
  router.get('/', (req, res, next) => {
    try {
      const { search, status, page, limit } = req.query;

      if (search !== undefined && typeof search !== 'string') {
        return res
          .status(400)
          .json({ error: 'Query parameter "search" must be a string' });
      }
      if (status !== undefined && typeof status !== 'string') {
        return res
          .status(400)
          .json({ error: 'Query parameter "status" must be a string' });
      }

      const conditions = [];
      const params = [];

      if (search && search.trim() !== '') {
        const pattern = `%${escapeLikePattern(search.trim())}%`;
        conditions.push(
          "(LOWER(name) LIKE LOWER(?) ESCAPE '\\' OR LOWER(serial_number) LIKE LOWER(?) ESCAPE '\\')"
        );
        params.push(pattern, pattern);
      }

      if (status && status.trim() !== '') {
        conditions.push('status = ?');
        params.push(status.trim());
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const isPaginated = page !== undefined || limit !== undefined;
      if (!isPaginated) {
        const sql = `SELECT ${SELECT_COLUMNS} FROM equipment ${whereClause} ORDER BY created_at DESC, rowid DESC`;
        const rows = db.prepare(sql).all(...params);
        return res.status(200).json(rows);
      }

      const pageRes = parsePositiveIntegerQuery(page, 'page', 1);
      if (pageRes.error) {
        return res.status(400).json({ error: pageRes.error });
      }

      const limitRes = parsePositiveIntegerQuery(limit, 'limit', 10);
      if (limitRes.error) {
        return res.status(400).json({ error: limitRes.error });
      }

      const parsedPage = pageRes.value;
      const parsedLimit = limitRes.value;
      const offset = (parsedPage - 1) * parsedLimit;

      const countRow = db
        .prepare(`SELECT COUNT(*) AS total FROM equipment ${whereClause}`)
        .get(...params);
      const total = countRow ? countRow.total : 0;
      const totalPages = total === 0 ? 0 : Math.ceil(total / parsedLimit);

      const paginatedSql = `SELECT ${SELECT_COLUMNS} FROM equipment ${whereClause} ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?`;
      const data = db
        .prepare(paginatedSql)
        .all(...params, parsedLimit, offset);

      return res.status(200).json({
        data,
        pagination: {
          page: parsedPage,
          limit: parsedLimit,
          total,
          totalPages,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // GET /equipment/:id
  router.get('/:id', (req, res, next) => {
    try {
      const record = getByIdStmt.get(req.params.id);
      if (!record) {
        return res.status(404).json({ error: 'Equipment not found' });
      }
      return res.status(200).json(record);
    } catch (err) {
      return next(err);
    }
  });

  // POST /equipment
  router.post('/', (req, res, next) => {
    try {
      const { errors, data } = validateCreateEquipment(req.body);
      if (errors.length > 0) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors,
        });
      }

      const existing = findBySerialCiStmt.get(data.serial_number);
      if (existing) {
        return res.status(409).json({
          error: 'An equipment record with this serial_number already exists',
        });
      }

      const record = {
        id: crypto.randomUUID(),
        name: data.name,
        serial_number: data.serial_number,
        category: data.category,
        status: data.status,
        location: data.location,
        created_at: new Date().toISOString(),
      };

      insertStmt.run(
        record.id,
        record.name,
        record.serial_number,
        record.category,
        record.status,
        record.location,
        record.created_at
      );

      return res.status(201).json(record);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({
          error: 'An equipment record with this serial_number already exists',
        });
      }
      return next(err);
    }
  });

  // PATCH /equipment/:id
  router.patch('/:id', (req, res, next) => {
    try {
      const existingRecord = getByIdStmt.get(req.params.id);
      if (!existingRecord) {
        return res.status(404).json({ error: 'Equipment not found' });
      }

      const { errors, data } = validateUpdateEquipment(req.body);
      if (errors.length > 0) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors,
        });
      }

      if (data.serial_number !== undefined) {
        const conflict = findBySerialCiStmt.get(data.serial_number);
        if (conflict && conflict.id !== existingRecord.id) {
          return res.status(409).json({
            error: 'An equipment record with this serial_number already exists',
          });
        }
      }

      const keys = Object.keys(data);
      const setClause = keys.map((key) => `${key} = ?`).join(', ');
      const values = keys.map((key) => data[key]);

      db.prepare(`UPDATE equipment SET ${setClause} WHERE id = ?`).run(
        ...values,
        existingRecord.id
      );

      const updatedRecord = getByIdStmt.get(existingRecord.id);
      return res.status(200).json(updatedRecord);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({
          error: 'An equipment record with this serial_number already exists',
        });
      }
      return next(err);
    }
  });

  // DELETE /equipment/:id
  router.delete('/:id', (req, res, next) => {
    try {
      const result = deleteByIdStmt.run(req.params.id);
      if (result.changes === 0) {
        return res.status(404).json({ error: 'Equipment not found' });
      }
      return res.status(200).json({
        message: 'Equipment deleted successfully',
        id: req.params.id,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createEquipmentRouter };
