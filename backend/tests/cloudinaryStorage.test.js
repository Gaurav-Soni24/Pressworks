import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The Cloudinary driver, with the SDK and network mocked: checks that files are
 * stored as private raw assets under the configured folder and read back through
 * short-lived signed URLs — without needing real credentials.
 */
const calls = { uploads: [], destroyed: [], prefixes: [], urls: [] };

vi.mock('cloudinary', () => {
  const v2 = {
    config: vi.fn(),
    uploader: {
      upload_stream: (options, cb) => ({
        end: (data) => {
          calls.uploads.push({ options, size: data.length });
          cb(null, { public_id: options.public_id });
        },
      }),
      destroy: async (id, options) => calls.destroyed.push({ id, options }),
    },
    api: {
      ping: async () => ({ status: 'ok' }),
      resource: async (id) => {
        if (id.endsWith('missing.pdf')) throw { error: { http_code: 404 } };
        return { public_id: id };
      },
      delete_resources_by_prefix: async (prefix) => {
        calls.prefixes.push(prefix);
        return { partial: false };
      },
    },
    utils: {
      private_download_url: (id, format, options) => {
        calls.urls.push({ id, format, options });
        return `https://api.cloudinary.test/download?public_id=${encodeURIComponent(id)}`;
      },
    },
  };
  return { v2, default: { v2 } };
});

let storage;

beforeEach(async () => {
  Object.assign(calls, { uploads: [], destroyed: [], prefixes: [], urls: [] });
  vi.resetModules();
  vi.stubEnv('STORAGE_DRIVER', 'cloudinary');
  vi.stubEnv('CLOUDINARY_CLOUD_NAME', 'demo-cloud');
  vi.stubEnv('CLOUDINARY_API_KEY', '123');
  vi.stubEnv('CLOUDINARY_API_SECRET', 'shh');
  vi.stubEnv('CLOUDINARY_FOLDER', 'pw-test');
  vi.stubGlobal('fetch', async (url) => (url.includes('gone.png') ? new Response('nope', { status: 404 }) : new Response(Buffer.from('%PDF-bytes'))));
  ({ storage } = await import('../src/services/storageService.js'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('cloudinary storage driver', () => {
  it('uploads as a private raw asset under the configured folder', async () => {
    await storage.put('orders/PW-000001/print.pdf', Buffer.from('%PDF'));
    expect(calls.uploads).toHaveLength(1);
    expect(calls.uploads[0].options).toMatchObject({
      public_id: 'pw-test/orders/PW-000001/print.pdf',
      resource_type: 'raw',
      type: 'authenticated',
      overwrite: true,
    });
  });

  it('reads through a signed, expiring download URL', async () => {
    const data = await storage.read('orders/PW-000001/print.pdf');
    expect(data.toString()).toBe('%PDF-bytes');
    const [{ id, options }] = calls.urls;
    expect(id).toBe('pw-test/orders/PW-000001/print.pdf');
    expect(options).toMatchObject({ resource_type: 'raw', type: 'authenticated' });
    expect(options.expires_at).toBeGreaterThan(Date.now() / 1000);
  });

  it('streams file contents', async () => {
    const chunks = [];
    for await (const chunk of await storage.stream('a/b.pdf')) chunks.push(chunk);
    expect(Buffer.concat(chunks).toString()).toBe('%PDF-bytes');
  });

  it('maps a missing file to 404', async () => {
    await expect(storage.read('uploads/gone.png')).rejects.toMatchObject({ statusCode: 404 });
    expect(await storage.exists('x/missing.pdf')).toBe(false);
    expect(await storage.exists('x/here.pdf')).toBe(true);
  });

  it('removes a file and everything under its prefix, and clears only its own folder', async () => {
    await storage.remove('orders/PW-000001/Output');
    expect(calls.destroyed[0].id).toBe('pw-test/orders/PW-000001/Output');
    expect(calls.prefixes).toContain('pw-test/orders/PW-000001/Output/');
    await storage.clear();
    expect(calls.prefixes).toContain('pw-test/');
  });

  it('rejects keys that try to escape the folder', async () => {
    await expect(storage.put('../other-app/x.pdf', Buffer.from('x'))).rejects.toMatchObject({ statusCode: 400 });
    await expect(storage.read('/abs.pdf')).rejects.toMatchObject({ statusCode: 400 });
  });

  it('verifies credentials at boot', async () => {
    await expect(storage.verify()).resolves.toBeUndefined();
  });
});
