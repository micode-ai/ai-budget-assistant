"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function migrate() {
    const usersWithoutSub = await prisma.user.findMany({
        where: { subscription: { is: null } },
        select: { id: true, email: true },
    });
    console.log(`Found ${usersWithoutSub.length} users without a subscription.\n`);
    if (usersWithoutSub.length === 0) {
        console.log('Nothing to migrate.');
        return;
    }
    const result = await prisma.subscription.createMany({
        data: usersWithoutSub.map((user) => ({
            userId: user.id,
            tier: 'free',
            status: 'active',
        })),
        skipDuplicates: true,
    });
    console.log(`Created ${result.count} subscription records.`);
    console.log('Migration complete.');
}
migrate()
    .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
})
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=migrate-existing-users.js.map