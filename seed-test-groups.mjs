import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
try {
  const result = await db.testGroup.createMany({
    data: [
      { name: "Haematology", translatedName: "血液學" },
      { name: "General Biochemistry", translatedName: "一般生物化學" },
    ].map((group) => ({ ...group, nameKey: group.name.toLowerCase() })),
    skipDuplicates: true,
  });
  console.log("Test groups added", result.count);
} finally {
  await db.$disconnect();
}
