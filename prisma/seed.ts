/**
 * 7h3kn0w3r Coffee — database seed
 * Run with: bun prisma/seed.ts
 */
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "crypto";
import { hashPassword } from "../src/lib/passwords";

const db = new PrismaClient();

function trackingRef() {
  return `7H3-${randomBytes(4).toString("hex").toUpperCase()}`;
}

const products = [
  {
    name: "7h3kn0w3r Signature Latte",
    description:
      "Our house icon: a double shot of bold espresso folded into silk-steamed milk, finished with a golden caramel drizzle and hand-poured rosetta art. The cup regulars whisper about.",
    price: 5.5,
    imageUrl: "/images/products/signature-latte.png",
    category: "Specialty",
  },
  {
    name: "Midnight Espresso",
    description:
      "A dark, daring double shot pulled long into the night. Thick tiger-striped crema, deep cocoa bitterness and a smoky finish for those who like their truth straight.",
    price: 3.25,
    imageUrl: "/images/products/midnight-espresso.png",
    category: "Espresso",
  },
  {
    name: "Caramel Mystery",
    description:
      "Slow-steamed milk layered over espresso with our secret caramel blend and a whisper of cinnamon. Nobody guesses the fifth ingredient. Nobody needs to.",
    price: 5.25,
    imageUrl: "/images/products/caramel-mystery.png",
    category: "Latte",
  },
  {
    name: "Dark Roast Americano",
    description:
      "Full-bodied dark roast pulled over hot water for a clean, intense cup. Strong, honest and unadorned — the morning ritual of thinkers.",
    price: 3.75,
    imageUrl: "/images/products/dark-roast-americano.png",
    category: "Espresso",
  },
  {
    name: "Hidden Mocha",
    description:
      "Espresso meets melted 70% dark chocolate under a veil of cocoa-dusted cream. A mocha with something to hide.",
    price: 5.75,
    imageUrl: "/images/products/hidden-mocha.png",
    category: "Mocha",
  },
  {
    name: "Velvet Flat White",
    description:
      "Ristretto shots crowned with velvet microfoam, served in a small cup. Smooth, strong, and dangerously easy to finish.",
    price: 4.75,
    imageUrl: "/images/products/velvet-flat-white.png",
    category: "Latte",
  },
  {
    name: "Golden Cortado",
    description:
      "Equal parts espresso and warm milk in a small glass. Short, balanced, golden — the connoisseur's quiet favorite.",
    price: 4.25,
    imageUrl: "/images/products/golden-cortado.png",
    category: "Espresso",
  },
  {
    name: "Whisper Cappuccino",
    description:
      "Classic proportions, cloud-like foam and a dusting of cocoa. Loud flavor, whispered delivery.",
    price: 4.5,
    imageUrl: "/images/products/whisper-cappuccino.png",
    category: "Espresso",
  },
  {
    name: "Enigma Cold Brew",
    description:
      "Steeped slowly for 18 hours in small batches. Dark, smooth and cold with hidden notes of dark cherry and toasted hazelnut.",
    price: 4.95,
    imageUrl: "/images/products/enigma-cold-brew.png",
    category: "Cold Brew",
  },
  {
    name: "Mystic Matcha Latte",
    description:
      "Ceremonial-grade matcha whisked into silky milk. Earthy, vivid and calmly energizing — the quiet cousin of our espresso family.",
    price: 5.5,
    imageUrl: "/images/products/mystic-matcha.png",
    category: "Specialty",
  },
  {
    name: "Butter Croissant",
    description:
      "Laminated over three days with French butter. Shatteringly flaky outside, tender and honeycombed within.",
    price: 3.25,
    imageUrl: "/images/products/butter-croissant.png",
    category: "Pastry",
  },
  {
    name: "Dark Secret Cookie",
    description:
      "A double chocolate chunk cookie with sea salt flakes and a molten center. Some secrets are worth keeping.",
    price: 2.95,
    imageUrl: "/images/products/chocolate-cookie.png",
    category: "Pastry",
  },
];

async function main() {
  console.log("Seeding 7h3kn0w3r Coffee…");

  // ---- Products ----
  for (const p of products) {
    const existing = await db.product.findFirst({ where: { name: p.name } });
    if (existing) {
      await db.product.update({
        where: { id: existing.id },
        data: { ...p, isAvailable: existing.name === "Mystic Matcha Latte" ? false : true },
      });
    } else {
      await db.product.create({
        data: {
          ...p,
          isAvailable: p.name !== "Mystic Matcha Latte", // demo: one sold-out item
        },
      });
    }
  }
  const allProducts = await db.product.findMany();
  console.log(`Products: ${allProducts.length}`);

  // ---- Demo accounts ----
  const users = [
    { email: "admin@7h3kn0w3r.coffee", fullName: "Ada Know3r", role: "admin", password: "Admin#12345" },
    { email: "barista@7h3kn0w3r.coffee", fullName: "Bri Barista", role: "barista", password: "Barista#12345" },
    { email: "customer@7h3kn0w3r.coffee", fullName: "Cleo Customer", role: "customer", password: "Customer#12345" },
    { email: "dana@7h3kn0w3r.coffee", fullName: "Dana Discoverer", role: "customer", password: "Customer#12345" },
    { email: "eve@7h3kn0w3r.coffee", fullName: "Eve Excustomer", role: "customer", password: "Customer#12345", isActive: false },
  ];

  for (const u of users) {
    const existing = await db.profile.findUnique({ where: { email: u.email } });
    if (!existing) {
      await db.profile.create({
        data: {
          email: u.email,
          fullName: u.fullName,
          role: u.role,
          isActive: u.isActive ?? true,
          passwordHash: hashPassword(u.password),
        },
      });
    }
  }
  const cleo = await db.profile.findUniqueOrThrow({ where: { email: "customer@7h3kn0w3r.coffee" } });
  const dana = await db.profile.findUniqueOrThrow({ where: { email: "dana@7h3kn0w3r.coffee" } });
  console.log("Demo users ready");

  // ---- Sample orders across the past 7 days ----
  const existingOrders = await db.order.count();
  if (existingOrders === 0) {
    const day = 86_400_000;
    const pick = (...idx: number[]) => idx.map((i) => allProducts[i]);

    type Spec = {
      user: string;
      status: string;
      daysAgo: number;
      hour: number;
      items: ReturnType<typeof pick>;
    };

    const specs: Spec[] = [
      // Today — active board for the barista demo
      { user: cleo.id, status: "pending", daysAgo: 0, hour: 8, items: pick(0, 10) },
      { user: dana.id, status: "pending", daysAgo: 0, hour: 9, items: pick(4) },
      { user: cleo.id, status: "preparing", daysAgo: 0, hour: 9, items: pick(2, 11) },
      { user: dana.id, status: "completed", daysAgo: 0, hour: 7, items: pick(3) },
      { user: cleo.id, status: "cancelled", daysAgo: 0, hour: 7, items: pick(6) },
      // Yesterday
      { user: dana.id, status: "completed", daysAgo: 1, hour: 10, items: pick(0, 11) },
      { user: cleo.id, status: "completed", daysAgo: 1, hour: 15, items: pick(8) },
      { user: dana.id, status: "completed", daysAgo: 1, hour: 17, items: pick(1, 10) },
      { user: cleo.id, status: "cancelled", daysAgo: 1, hour: 11, items: pick(7) },
      // 2 days ago
      { user: cleo.id, status: "completed", daysAgo: 2, hour: 9, items: pick(5, 11) },
      { user: dana.id, status: "completed", daysAgo: 2, hour: 13, items: pick(2) },
      // 3 days ago
      { user: dana.id, status: "completed", daysAgo: 3, hour: 16, items: pick(0, 3) },
      { user: cleo.id, status: "completed", daysAgo: 3, hour: 12, items: pick(4, 10) },
      { user: dana.id, status: "cancelled", daysAgo: 3, hour: 18, items: pick(9) },
      // 4 days ago
      { user: cleo.id, status: "completed", daysAgo: 4, hour: 11, items: pick(1, 11) },
      { user: dana.id, status: "completed", daysAgo: 4, hour: 14, items: pick(6, 10) },
      // 5 days ago
      { user: dana.id, status: "completed", daysAgo: 5, hour: 10, items: pick(8, 11) },
      { user: cleo.id, status: "completed", daysAgo: 5, hour: 16, items: pick(2) },
      // 6 days ago
      { user: cleo.id, status: "completed", daysAgo: 6, hour: 9, items: pick(0) },
      { user: dana.id, status: "completed", daysAgo: 6, hour: 15, items: pick(5, 10) },
    ];

    for (const spec of specs) {
      const created = new Date(Date.now() - spec.daysAgo * day);
      created.setHours(spec.hour, Math.floor(Math.random() * 59), 0, 0);

      const lines = spec.items.map((product) => {
        const quantity = 1 + Math.floor(Math.random() * 2);
        return {
          productId: product.id,
          productName: product.name,
          quantity,
          unitPrice: product.price,
          subtotal: Math.round(product.price * quantity * 100) / 100,
        };
      });
      const totalAmount =
        Math.round(lines.reduce((s, l) => s + l.subtotal, 0) * 100) / 100;

      const order = await db.order.create({
        data: {
          userId: spec.user,
          status: spec.status,
          totalAmount,
          trackingRef: trackingRef(),
          createdAt: created,
          updatedAt: created,
        },
      });
      await db.orderItem.createMany({
        data: lines.map((l) => ({ ...l, orderId: order.id })),
      });
    }
    console.log(`Sample orders: ${specs.length}`);
  } else {
    console.log(`Orders already present (${existingOrders}) — skipping order seed`);
  }

  console.log("Seed complete ✔");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
