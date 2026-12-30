import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { urineDefaults } from "./urine";
const db = new PrismaClient();
try {
  await db.$transaction(async (tx) => {
    const group = await tx.testGroup.upsert({
      where: { nameKey: "urine" },
      update: {},
      create: { name: "Urine", nameKey: "urine", translatedName: "尿液檢查" },
    });
    const { count } = await tx.urineTest.createMany({
      data: urineDefaults.map((test) => ({ ...test, groupId: group.id })),
      skipDuplicates: true,
    });
    console.log("Urine FEME definitions added", count);
  });
} finally {
  await db.$disconnect();
}
