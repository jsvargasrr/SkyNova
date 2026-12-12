import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const source = join(root, '../src/data');
const target = join(root, '../dist/data');

mkdirSync(target, { recursive: true });
cpSync(source, target, { recursive: true });
