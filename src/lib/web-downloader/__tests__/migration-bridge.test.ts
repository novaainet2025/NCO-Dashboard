import { performClientSideMigration } from '../migration-bridge';
import { migrateToNextJs } from '../nextjs-migrator';

// Mock dependencies
jest.mock('../nextjs-migrator', () => ({
  migrateToNextJs: jest.fn().mockReturnValue({
    pages: [],
    components: [],
    publicAssets: [],
    routes: [],
    warnings: [],
    stats: {
      totalPages: 0,
      totalComponents: 0,
      totalAssets: 0,
      imagesConverted: 0,
      linksConverted: 0
    }
  })
}));

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('performClientSideMigration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should throw error if fetch fails', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      statusText: 'Not Found'
    });

    await expect(performClientSideMigration('task-123')).rejects.toThrow('Failed to fetch analysis data: Not Found');
  });

  it('should throw error if no html files found', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ pages: [] })
    });

    await expect(performClientSideMigration('task-123')).rejects.toThrow('No HTML files found');
  });

  it('should call migrateToNextJs with extracted files', async () => {
    const mockData = {
      pages: [
        {
          url: 'http://example.com',
          htmlFiles: [
            { path: 'index.html', content: '<html><body>Hello</body></html>' }
          ]
        }
      ]
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockData
    });

    await performClientSideMigration('task-123');

    expect(migrateToNextJs).toHaveBeenCalledWith(
      [{ path: 'index.html', content: '<html><body>Hello</body></html>' }],
      'http://example.com'
    );
  });
});
