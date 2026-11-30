import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client.js';

const adapter = new PrismaPg({
  connectionString:
    process.env.DATABASE_URL ??
    'postgresql://foundit:foundit@localhost:5432/foundit?schema=public',
});
const prisma = new PrismaClient({ adapter });

const CATEGORY_NAMES = [
  'Électronique',
  'Documents',
  'Accessoires',
  'Vêtements',
  'Autres',
];

async function main(): Promise<void> {
  for (const name of CATEGORY_NAMES) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }

  const password = process.env.SEED_PASSWORD ?? 'Admin12345';
  const passwordHash = await hash(password, 10);

  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@foundit.local';
  const memberEmail = process.env.SEED_MEMBER_EMAIL ?? 'member@foundit.local';

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: 'ADMIN' as never },
    create: {
      fullName: 'Administrateur FoundIt',
      email: adminEmail,
      passwordHash,
      role: 'ADMIN' as never,
    },
  });

  await prisma.user.upsert({
    where: { email: memberEmail },
    update: {},
    create: {
      fullName: 'Membre FoundIt',
      email: memberEmail,
      passwordHash,
    },
  });

  if ((await prisma.itemReport.count()) === 0) {
    const author = await prisma.user.findUniqueOrThrow({ where: { email: memberEmail } });
    const category = await prisma.category.findUniqueOrThrow({
      where: { name: 'Électronique' },
    });

    await prisma.itemReport.create({
      data: {
        title: 'iPhone 14 Pro noir',
        description: 'Téléphone retrouvé près de la bibliothèque universitaire.',
        type: 'FOUND' as never,
        country: 'Tunisie',
        city: 'Tunis',
        locationDetails: 'El Manar',
        itemDate: new Date('2026-11-28T00:00:00Z'),
        moderationStatus: 'APPROVED' as never,
        resolutionStatus: 'OPEN' as never,
        userId: author.id,
        categoryId: category.id,
      },
    });
  }

  console.log('Seed complete: categories, admin, member and one approved report.');
  console.log(`Seed password: ${password} (change it via SEED_PASSWORD).`);
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
