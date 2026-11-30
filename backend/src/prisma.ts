import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

const adapter = new PrismaPg({
  connectionString:
    process.env.DATABASE_URL ??
    'postgresql://foundit:foundit@localhost:5432/foundit?schema=public',
});

export const prisma = new PrismaClient({ adapter });
