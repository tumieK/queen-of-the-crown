import os from "node:os";
import path from "node:path";
// Tests always run against an isolated database — never the development/production DB.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "postgresql://qotc:qotc_dev_pw@localhost:5432/qotc_test?schema=public";
process.env.SESSION_SECRET = "test-secret-0123456789abcdef0123456789abcdef";
process.env.APP_URL = "http://localhost:3000";
process.env.EMAIL_DRIVER = "disabled";
process.env.STORAGE_DRIVER = "local";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), "qotc-test-uploads");
(process.env as Record<string, string>).NODE_ENV = "test";
