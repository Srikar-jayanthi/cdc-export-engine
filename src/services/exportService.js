const pool = require('../db');
const fs = require('fs');
const path = require('path');
const { format } = require('fast-csv');

async function runExport(consumerId, jobId, outputFilename, exportType) {
  const startTime = Date.now();
  
  console.log(JSON.stringify({
    event: 'Export job started',
    jobId,
    consumerId,
    exportType,
    timestamp: new Date().toISOString()
  }));

  let client;
  try {
    client = await pool.connect();
    const outputPath = path.join(__dirname, '../../output', outputFilename);
    const stream = fs.createWriteStream(outputPath);
    
    let queryText = '';
    let queryParams = [];
    let lastExportedAt = '1970-01-01T00:00:00.000Z';

    if (exportType !== 'full') {
      const wmResult = await client.query(
        'SELECT last_exported_at FROM watermarks WHERE consumer_id = $1',
        [consumerId]
      );
      if (wmResult.rows.length > 0) {
        lastExportedAt = wmResult.rows[0].last_exported_at.toISOString();
      }
    }

    if (exportType === 'full') {
      queryText = 'SELECT id, name, email, created_at, updated_at, is_deleted FROM users WHERE is_deleted = FALSE ORDER BY updated_at ASC';
    } else if (exportType === 'incremental') {
      queryText = 'SELECT id, name, email, created_at, updated_at, is_deleted FROM users WHERE is_deleted = FALSE AND updated_at > $1 ORDER BY updated_at ASC';
      queryParams = [lastExportedAt];
    } else if (exportType === 'delta') {
      queryText = `
        SELECT 
          CASE
            WHEN is_deleted = TRUE THEN 'DELETE'
            WHEN created_at = updated_at THEN 'INSERT'
            ELSE 'UPDATE'
          END AS operation,
          id, name, email, created_at, updated_at, is_deleted
        FROM users
        WHERE updated_at > $1
        ORDER BY updated_at ASC
      `;
      queryParams = [lastExportedAt];
    }

    const { rows } = await client.query(queryText, queryParams);
    
    const csvStream = format({ headers: true });
    csvStream.pipe(stream);

    let maxUpdatedAt = null;
    rows.forEach(row => {
      if (!maxUpdatedAt || row.updated_at > maxUpdatedAt) {
        maxUpdatedAt = row.updated_at;
      }
      const outputRow = { ...row };
      if (outputRow.created_at) outputRow.created_at = outputRow.created_at.toISOString();
      if (outputRow.updated_at) outputRow.updated_at = outputRow.updated_at.toISOString();
      csvStream.write(outputRow);
    });
    
    csvStream.end();

    await new Promise((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
    });

    if (maxUpdatedAt) {
      await client.query('BEGIN');
      await client.query(`
        INSERT INTO watermarks (consumer_id, last_exported_at, updated_at)
        VALUES ($1, $2, NOW())
        ON CONFLICT (consumer_id)
        DO UPDATE SET last_exported_at = EXCLUDED.last_exported_at, updated_at = EXCLUDED.updated_at
      `, [consumerId, maxUpdatedAt]);
      await client.query('COMMIT');
    }

    const duration = Date.now() - startTime;
    console.log(JSON.stringify({
      event: 'Export job completed',
      jobId,
      rowsExported: rows.length,
      duration,
      timestamp: new Date().toISOString()
    }));

  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(e => console.error(e));
    }
    console.error(JSON.stringify({
      event: 'Export job failed',
      jobId,
      error: error.message,
      timestamp: new Date().toISOString()
    }));
  } finally {
    if (client) {
      client.release();
    }
  }
}

module.exports = {
  runExport
};
