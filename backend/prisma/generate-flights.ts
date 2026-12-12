import { PrismaClient } from '@prisma/client';
import { generateFlightWindow } from './inventory';

const prisma = new PrismaClient();
const horizonDays = Number(process.argv[2] ?? process.env.SEED_HORIZON_DAYS ?? 90);

async function main(): Promise<void> {
  if (!Number.isInteger(horizonDays) || horizonDays < 1 || horizonDays > 90) {
    throw new Error('Horizon must be an integer from 1 to 90');
  }
  const created = await prisma.$transaction((tx) => generateFlightWindow(tx, horizonDays), {
    maxWait: 10_000,
    timeout: 180_000,
  });
  console.log(`Flight window ready. New flights: ${created}. Horizon: ${horizonDays} days.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
