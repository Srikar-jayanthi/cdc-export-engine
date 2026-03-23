const request = require('supertest');
const app = require('../src/index');
const exportService = require('../src/services/exportService');
const pool = require('../src/db');

jest.mock('../src/services/exportService');
jest.mock('../src/db');

describe('Exports API', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /health', () => {
    it('should return 200 ok', async () => {
      const res = await request(app).get('/health');
      expect(res.statusCode).toEqual(200);
      expect(res.body.status).toEqual('ok');
    });
  });

  describe('POST /exports/full', () => {
    it('should require X-Consumer-ID', async () => {
      const res = await request(app).post('/exports/full');
      expect(res.statusCode).toEqual(400);
      expect(res.body.error).toEqual('Missing X-Consumer-ID header');
    });

    it('should return 202 and start export', async () => {
      const res = await request(app)
        .post('/exports/full')
        .set('X-Consumer-ID', 'consumer-1');
      expect(res.statusCode).toEqual(202);
      expect(res.body.jobId).toBeDefined();
      expect(res.body.status).toEqual('started');
      expect(res.body.exportType).toEqual('full');
      expect(exportService.runExport).toHaveBeenCalled();
    });
  });

  describe('GET /exports/watermark', () => {
    it('should return 404 if watermark not found', async () => {
      pool.query.mockResolvedValue({ rows: [] });
      const res = await request(app)
        .get('/exports/watermark')
        .set('X-Consumer-ID', 'consumer-1');
      expect(res.statusCode).toEqual(404);
    });

    it('should return 200 with watermark', async () => {
        pool.query.mockResolvedValue({ 
            rows: [{ last_exported_at: '2023-01-01T00:00:00.000Z' }] 
        });
        const res = await request(app)
          .get('/exports/watermark')
          .set('X-Consumer-ID', 'consumer-1');
        expect(res.statusCode).toEqual(200);
        expect(res.body.lastExportedAt).toEqual('2023-01-01T00:00:00.000Z');
      });
      
    it('should return 500 on error', async () => {
        pool.query.mockRejectedValue(new Error('fail'));
        const res = await request(app)
          .get('/exports/watermark')
          .set('X-Consumer-ID', 'consumer-1');
        expect(res.statusCode).toEqual(500);
      });
  });

  describe('POST /exports/incremental', () => {
    it('should return 202 and start export', async () => {
      const res = await request(app)
        .post('/exports/incremental')
        .set('X-Consumer-ID', 'consumer-1');
      expect(res.statusCode).toEqual(202);
      expect(res.body.exportType).toEqual('incremental');
      expect(exportService.runExport).toHaveBeenCalled();
    });
  });

  describe('POST /exports/delta', () => {
    it('should return 202 and start export', async () => {
      const res = await request(app)
        .post('/exports/delta')
        .set('X-Consumer-ID', 'consumer-1');
      expect(res.statusCode).toEqual(202);
      expect(res.body.exportType).toEqual('delta');
      expect(exportService.runExport).toHaveBeenCalled();
    });
  });
});
