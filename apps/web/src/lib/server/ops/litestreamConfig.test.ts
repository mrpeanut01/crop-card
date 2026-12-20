import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const config = readFileSync(resolve(__dirname, '../../../../../../infra/litestream.yml'), 'utf8');

const UNIT_S: Record<string, number> = { s: 1, m: 60, h: 3600 };

function seconds(block: string, key: string): number | null {
  const m = new RegExp(`^\\s+${key}:\\s*(\\d+)([smh])\\s*$`, 'm').exec(block);
  return m ? Number(m[1]) * UNIT_S[m[2]] : null;
}

const blocks = config
  .split(/^ {2}- path: /m)
  .slice(1)
  .map((text) => ({ db: text.split('\n')[0].trim(), text }));

describe('infra/litestream.yml', () => {
  it('lists the app and marketplace databases', () => {
    expect(blocks.map((b) => b.db)).toEqual(['/data/cropcard.db', '/data/marketplace.db']);
  });

  // Litestream deletes expired generations only when its retention ticker
  // fires (default 1h). Scale-to-zero instances live about 4 minutes (5th
  // percentile 239 s), so a longer interval never fires, generations pile up
  // and every boot lists all of them.
  it.each(blocks)('runs the retention check within a short instance life: $db', ({ text }) => {
    const interval = seconds(text, 'retention-check-interval');
    expect(interval).not.toBeNull();
    expect(interval!).toBeGreaterThanOrEqual(60);
    expect(interval!).toBeLessThanOrEqual(180);
  });

  it.each(blocks)('keeps 24 hours of restore points: $db', ({ text }) => {
    expect(seconds(text, 'retention')).toBe(24 * 3600);
  });
});
