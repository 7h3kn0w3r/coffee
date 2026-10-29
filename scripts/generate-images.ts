import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';
import path from 'path';

const OUT = '/home/z/my-project/public/images';

const STYLE =
  'professional product photography, centered composition, warm cream seamless background, soft natural window light, espresso brown and caramel gold tones, premium artisan coffee shop aesthetic, shallow depth of field, high quality, detailed';

const images: Array<{ file: string; prompt: string; size: string }> = [
  // ---- Product images (square) ----
  {
    file: 'products/signature-latte.png',
    size: '1024x1024',
    prompt: `Artisan signature latte in an elegant cream ceramic cup on rustic dark wood board, intricate rosetta latte art with golden caramel drizzle, a few coffee beans scattered beside, ${STYLE}`,
  },
  {
    file: 'products/midnight-espresso.png',
    size: '1024x1024',
    prompt: `Double shot of dark espresso in a small matte black ceramic cup with thick golden tiger crema, scattered roasted coffee beans, moody warm light, ${STYLE}`,
  },
  {
    file: 'products/caramel-mystery.png',
    size: '1024x1024',
    prompt: `Caramel latte in a clear glass mug showing beautiful layers, whipped cream swirl, caramel sauce drizzle and a cinnamon stick, ${STYLE}`,
  },
  {
    file: 'products/dark-roast-americano.png',
    size: '1024x1024',
    prompt: `Long black americano coffee in a tall clear glass, gentle steam rising, dark roast richness, coffee beans on wooden table, ${STYLE}`,
  },
  {
    file: 'products/hidden-mocha.png',
    size: '1024x1024',
    prompt: `Rich chocolate mocha in a ceramic mug topped with dark chocolate shavings and cocoa dust, elegant indulgent look, ${STYLE}`,
  },
  {
    file: 'products/velvet-flat-white.png',
    size: '1024x1024',
    prompt: `Flat white coffee with velvety microfoam heart latte art in a small terracotta ceramic cup, minimalist cafe styling, ${STYLE}`,
  },
  {
    file: 'products/golden-cortado.png',
    size: '1024x1024',
    prompt: `Cortado in a small clear glass showing perfect layers of espresso and silky steamed milk, golden caramel tones, ${STYLE}`,
  },
  {
    file: 'products/whisper-cappuccino.png',
    size: '1024x1024',
    prompt: `Classic cappuccino with thick cloud-like milk foam dusted with cocoa powder in a cream ceramic cup on saucer, ${STYLE}`,
  },
  {
    file: 'products/enigma-cold-brew.png',
    size: '1024x1024',
    prompt: `Cold brew coffee in a tall glass with large crystal clear ice cubes, dark smooth coffee, condensation drops on glass, ${STYLE}`,
  },
  {
    file: 'products/mystic-matcha.png',
    size: '1024x1024',
    prompt: `Iced matcha green tea latte in a tall glass with distinct layers of milk and vibrant matcha, bamboo whisk beside, ${STYLE}`,
  },
  {
    file: 'products/butter-croissant.png',
    size: '1024x1024',
    prompt: `Golden flaky butter croissant with visible layers on a rustic wooden board, light dusting of flour, bakery style, ${STYLE}`,
  },
  {
    file: 'products/chocolate-cookie.png',
    size: '1024x1024',
    prompt: `Double chocolate chip cookie with melted dark chocolate chunks and sea salt flakes, stacked on parchment paper, ${STYLE}`,
  },
  // ---- Hero & about ----
  {
    file: 'hero-cup.png',
    size: '1024x1024',
    prompt: `Overhead top view of an artisan latte cup with stunning rosetta latte art, surrounded by scattered roasted coffee beans and caramel drizzle art on a warm cream linen tablecloth, soft morning light, premium coffee shop aesthetic, high quality, detailed`,
  },
  {
    file: 'about.png',
    size: '1152x864',
    prompt: `Interior scene of a premium mysterious specialty coffee shop, barista in dark apron pouring latte art at a warm wooden espresso bar, warm Edison bulb lighting, espresso brown and caramel gold tones, cozy premium ambiance, professional photography, high quality, detailed`,
  },
  // ---- Background textures ----
  {
    file: 'bg-dark.jpg',
    size: '1440x720',
    prompt: `Dark espresso brown moody cafe background texture, very dark roasted coffee beans scattered sparsely on dark wood, subtle warm vignette, deep dark brown #2B1B16 tones, elegant premium, minimal, high quality`,
  },
  {
    file: 'bg-cream.jpg',
    size: '1440x720',
    prompt: `Warm cream textured plaster wall background, subtle artisan paper texture, soft even lighting, warm cream #F5EFE6 tone, minimal elegant, no objects, high quality`,
  },
];

async function main() {
  fs.mkdirSync(path.join(OUT, 'products'), { recursive: true });
  const zai = await ZAI.create();

  for (const job of images) {
    const outPath = path.join(OUT, job.file);
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 10000) {
      console.log(`SKIP (exists): ${job.file}`);
      continue;
    }
    let done = false;
    for (let attempt = 1; attempt <= 5 && !done; attempt++) {
      try {
        const res = await zai.images.generations.create({
          prompt: job.prompt,
          size: job.size as '1024x1024',
        });
        const b64 = res.data?.[0]?.base64;
        if (!b64) throw new Error('no image in response');
        fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
        console.log(`OK: ${job.file}`);
        done = true;
      } catch (e) {
        const msg = (e as Error).message || '';
        console.log(`FAIL(${attempt}) ${job.file}: ${msg.slice(0, 120)}`);
        // 429 → wait longer
        await new Promise((r) => setTimeout(r, msg.includes('429') ? 8000 * attempt : 2500 * attempt));
      }
    }
    if (!done) console.log(`GIVEUP: ${job.file}`);
    await new Promise((r) => setTimeout(r, 1500));
  }
  console.log('ALL_DONE');
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
