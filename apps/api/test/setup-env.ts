process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://lojist:lojist@localhost:5432/lojist_test?schema=public';
process.env.DATABASE_URL_UNPOOLED = process.env.DATABASE_URL;
process.env.JWT_ACCESS_SECRET = 'test-secret-0123456789-0123456789-abcdef';
process.env.FIPE_PROVIDER = 'none';
process.env.PLATE_PROVIDER = 'none';
process.env.STORAGE_LOCAL_DIR = require('node:path').join(require('node:os').tmpdir(), 'lojist-test-uploads');
process.env.DISABLE_RATE_LIMIT = 'true';
