import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CHECKSUMS, HEADER, check, listFiles, sha256, write } from './shadcn-checksums.mjs';

/** @type {string} */
let dir;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'shadcn-'));
  mkdirSync(join(dir, 'ui'));
  mkdirSync(join(dir, 'lib', 'nested'), { recursive: true });
  writeFileSync(join(dir, 'ui', 'button.tsx'), 'export const Button = 1;\n');
  writeFileSync(join(dir, 'ui', 'Avatar.tsx'), 'export const Avatar = 1;\n');
  writeFileSync(join(dir, 'lib', 'nested', 'deep.ts'), 'export {};\n');
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const checksumLines = () => readFileSync(join(dir, CHECKSUMS), 'utf8').split('\n');

describe('write', () => {
  it('writes the header, then one sorted line per file with its SHA-256, and ends with a newline', () => {
    write(dir);
    const lines = checksumLines();
    expect(lines[0]).toBe(HEADER);
    expect(lines.at(-1)).toBe('');
    const paths = lines.slice(1, -1).map((line) => line.slice(66));
    expect(paths).toEqual(['README.md', 'lib/nested/deep.ts', 'ui/Avatar.tsx', 'ui/button.tsx']);
    expect(lines[4]).toBe(`${sha256(join(dir, 'ui', 'button.tsx'))}  ui/button.tsx`);
  });

  it('lists README.md and never the checksum file itself', () => {
    write(dir);
    expect(listFiles(dir)).toContain('README.md');
    expect(listFiles(dir)).not.toContain(CHECKSUMS);
  });

  it('creates a missing folder', () => {
    const fresh = join(dir, 'fresh');
    write(fresh);
    expect(check(fresh)).toMatchObject({ ok: true, count: 1 });
  });
});

describe('check', () => {
  it('passes right after write', () => {
    write(dir);
    expect(check(dir)).toEqual({ ok: true, count: 4, problems: [], missingFile: false });
  });

  it('names a file edited by hand', () => {
    write(dir);
    writeFileSync(join(dir, 'ui', 'button.tsx'), 'export const Button = 2;\n');
    expect(check(dir)).toMatchObject({ ok: false, problems: ['changed: ui/button.tsx'] });
  });

  it('names a file added by hand', () => {
    write(dir);
    writeFileSync(join(dir, 'ui', 'extra.tsx'), 'export {};\n');
    expect(check(dir).problems).toEqual([`not in ${CHECKSUMS}: ui/extra.tsx`]);
  });

  it('names a listed file that was deleted', () => {
    write(dir);
    rmSync(join(dir, 'ui', 'Avatar.tsx'));
    expect(check(dir).problems).toEqual(['missing: ui/Avatar.tsx']);
  });

  it('treats a malformed line as an edit of the checksum file', () => {
    write(dir);
    writeFileSync(join(dir, CHECKSUMS), `${checksumLines().join('\n')}garbage\n`);
    expect(check(dir)).toMatchObject({ ok: false });
    expect(check(dir).problems).toContain(`malformed line 6 of ${CHECKSUMS}`);
  });

  it('treats a changed header as an edit of the checksum file', () => {
    write(dir);
    const lines = checksumLines();
    lines[0] = '# edited';
    writeFileSync(join(dir, CHECKSUMS), lines.join('\n'));
    expect(check(dir).problems).toContain(`malformed line 1 of ${CHECKSUMS}`);
  });

  it('names a path listed twice', () => {
    write(dir);
    const lines = checksumLines();
    writeFileSync(join(dir, CHECKSUMS), `${lines.join('\n')}${lines[1] ?? ''}\n`);
    expect(check(dir)).toMatchObject({ ok: false });
    expect(check(dir).problems).toContain(`duplicate line 6 of ${CHECKSUMS}`);
  });

  it('names a symlink, which the CLI never writes', () => {
    write(dir);
    symlinkSync(join(dir, 'ui', 'button.tsx'), join(dir, 'ui', 'link.tsx'));
    expect(check(dir).problems).toEqual(['unexpected entry: ui/link.tsx']);
  });

  it('fails when the checksum file is missing but files exist', () => {
    expect(check(dir)).toEqual({ ok: false, count: 0, problems: [], missingFile: true });
  });

  it('passes on a missing or an empty folder', () => {
    expect(check(join(dir, 'none')).ok).toBe(true);
    const empty = join(dir, 'empty');
    mkdirSync(empty);
    expect(check(empty)).toMatchObject({ ok: true, count: 0 });
  });
});
