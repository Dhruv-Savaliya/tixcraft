import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const config = JSON.parse(readFileSync(resolve(__dirname, '../vercel.json'), 'utf-8')) as Record<
  string,
  unknown
>;

describe('vercel.json', () => {
  it('pins the Next.js output directory so a wrong dashboard value cannot break the deploy', () => {
    expect(config.framework).toBe('nextjs');
    expect(config.outputDirectory).toBe('.next');
  });

  it('builds the shared contracts package before the web app', () => {
    const build = String(config.buildCommand);
    expect(build).toContain('pnpm build:contracts');
    expect(build).toContain('pnpm --filter @tixcraft/web build');
    expect(build.indexOf('build:contracts')).toBeLessThan(build.indexOf('--filter @tixcraft/web'));
  });
});
