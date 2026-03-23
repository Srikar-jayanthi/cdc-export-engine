const express = require('express');
const router = express.Router();
const exportService = require('../services/exportService');
const uuid = require('uuid');
const pool = require('../db');

const requireConsumerId = (req, res, next) => {
  const consumerId = req.get('X-Consumer-ID');
  if (!consumerId) {
    return res.status(400).json({ error: 'Missing X-Consumer-ID header' });
  }
  req.consumerId = consumerId;
  next();
};

router.post('/full', requireConsumerId, (req, res) => {
  const jobId = uuid.v4();
  const timestamp = Date.now();
  const outputFilename = `full_${req.consumerId}_${timestamp}.csv`;

  exportService.runExport(req.consumerId, jobId, outputFilename, 'full');

  res.status(202).json({
    jobId,
    status: 'started',
    exportType: 'full',
    outputFilename
  });
});

router.post('/incremental', requireConsumerId, (req, res) => {
  const jobId = uuid.v4();
  const timestamp = Date.now();
  const outputFilename = `incremental_${req.consumerId}_${timestamp}.csv`;

  exportService.runExport(req.consumerId, jobId, outputFilename, 'incremental');

  res.status(202).json({
    jobId,
    status: 'started',
    exportType: 'incremental',
    outputFilename
  });
});

router.post('/delta', requireConsumerId, (req, res) => {
  const jobId = uuid.v4();
  const timestamp = Date.now();
  const outputFilename = `delta_${req.consumerId}_${timestamp}.csv`;

  exportService.runExport(req.consumerId, jobId, outputFilename, 'delta');

  res.status(202).json({
    jobId,
    status: 'started',
    exportType: 'delta',
    outputFilename
  });
});

router.get('/watermark', requireConsumerId, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT last_exported_at FROM watermarks WHERE consumer_id = $1',
      [req.consumerId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Watermark not found' });
    }

    res.json({
      consumerId: req.consumerId,
      lastExportedAt: result.rows[0].last_exported_at
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
