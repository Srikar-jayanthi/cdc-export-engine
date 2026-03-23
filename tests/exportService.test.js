const fs = require('fs');
const fastCsv = require('fast-csv');
const pool = require('../src/db');
const { runExport } = require('../src/services/exportService');

jest.mock('fs');
jest.mock('fast-csv');
jest.mock('../src/db');

describe('Export Service', () => {
  let mockClient;
  let mockStream;
  let mockCsvStream;

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockClient = {
      query: jest.fn(),
      release: jest.fn()
    };
    pool.connect.mockResolvedValue(mockClient);

    mockStream = {
      on: jest.fn(),
    };
    fs.createWriteStream.mockReturnValue(mockStream);

    mockCsvStream = {
      pipe: jest.fn(),
      write: jest.fn(),
      end: jest.fn()
    };
    fastCsv.format.mockReturnValue(mockCsvStream);
  });

  const attachFinishEvent = () => {
    mockStream.on.mockImplementation((event, cb) => {
      if (event === 'finish') cb();
    });
  };

  it('runs full export successfully', async () => {
    mockClient.query.mockResolvedValue({
      rows: [
        { id: 1, updated_at: new Date('2023-01-01T00:00:00.000Z') }
      ]
    });
    attachFinishEvent();

    await runExport('consumer-1', 'job-1', 'out.csv', 'full');

    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    expect(mockCsvStream.write).toHaveBeenCalled();
  });

  it('runs incremental export successfully', async () => {
    mockClient.query
        .mockResolvedValueOnce({ rows: [{ last_exported_at: new Date('2020-01-01T00:00:00.000Z') }] })
        .mockResolvedValueOnce({ rows: [{ id: 2, updated_at: new Date('2023-01-02T00:00:00.000Z') }] })
        .mockResolvedValue({});
    attachFinishEvent();

    await runExport('consumer-2', 'job-2', 'inc.csv', 'incremental');

    expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('AND updated_at > $1'), [expect.any(String)]);
  });

  it('runs delta export successfully', async () => {
    mockClient.query
        .mockResolvedValueOnce({ rows: [] }) // no watermark
        .mockResolvedValueOnce({ rows: [{ id: 3, updated_at: new Date('2023-01-03T00:00:00.000Z') }] })
        .mockResolvedValue({});
    attachFinishEvent();

    await runExport('consumer-3', 'job-3', 'del.csv', 'delta');

    expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('WHERE updated_at > $1'), [expect.any(String)]);
  });

  it('handles errors properly', async () => {
    mockClient.query.mockRejectedValue(new Error('DB Error'));

    await runExport('consumer-1', 'job-4', 'err.csv', 'full');

    expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    expect(mockClient.release).toHaveBeenCalled();
  });

  it('handles errors when db connection fails', async () => {
    pool.connect.mockRejectedValue(new Error('Connection failed'));
    
    await runExport('consumer-x', 'job-5', 'fail.csv', 'full');
    expect(pool.connect).toHaveBeenCalled();
  });
});
