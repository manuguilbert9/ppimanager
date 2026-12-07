import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const dynamic = 'force-static';

export async function GET() {
  const model = await readFile(join(process.cwd(), 'node_modules', '@tesseract.js-data', 'fra', '4.0.0_best_int', 'fra.traineddata.gz'));
  return new Response(new Uint8Array(model), {
    headers: {
      'Content-Type': 'application/gzip',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}