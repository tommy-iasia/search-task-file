'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdir, mkdtemp, rm, writeFile } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { fileURLToPath } = require('node:url');
const { formatMatch } = require('../src/output');

const installDir = path.resolve(__dirname, '..');
const cli = path.join(installDir, 'src', 'cli.js');

async function fixture(t, files) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'search-task-file-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const [parts, content] of files) {
    const file = path.join(root, ...parts);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  return root;
}

function run(root, args, input = '') {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: root, input, encoding: 'utf8', timeout: 5000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return result;
}

function matches(result) {
  return result.stdout.trimEnd().split(/\r?\n/).filter(Boolean);
}

test('visits entries in reverse order while giving deeper folders a turn', async t => {
  const root = await fixture(t, [
    [['z-task.txt'], ''],
    [['y-task.mp4', 'z-nested-task.txt'], ''],
    [['y-task.mp4', 'a-nested-task.txt'], ''],
    [['x-task.txt'], ''],
    [['a-task.txt'], ''],
    [['w-task.MP4'], ''],
    [['.git', 'git-task.txt'], ''],
    [['.SVN', 'svn-task.txt'], ''],
  ]);
  const result = run(root, ['file name', 'task']);
  assert.equal(result.stderr, '');
  assert.deepEqual(matches(result), [
    path.join(root, 'z-task.txt'),
    path.join(root, 'y-task.mp4'),
    path.join(root, 'y-task.mp4', 'z-nested-task.txt'),
    path.join(root, 'x-task.txt'),
    path.join(root, 'y-task.mp4', 'a-nested-task.txt'),
    path.join(root, 'a-task.txt'),
  ]);
});

test('streams and matches both queues, including across chunk boundaries', async t => {
  const text = 'literal\nmatch';
  const root = await fixture(t, [
    [['z-large.txt'], 'x'.repeat(8 * 1024 * 1024 - 4) + text],
    [['y-large.txt'], 'x'.repeat(8 * 1024 * 1024) + text],
    [['b-small.txt'], 'x'.repeat(64 * 1024 - 4) + text.repeat(2)],
    [['a-small.txt'], text.toUpperCase()],
    [['video.mp4'], text],
    [['.svn', 'ignored.txt'], text],
  ]);
  const result = run(root, ['file content', text]);
  assert.equal(result.stderr, '');
  assert.deepEqual(matches(result).sort(), [
    path.join(root, 'b-small.txt'),
    path.join(root, 'y-large.txt'),
    path.join(root, 'z-large.txt'),
  ]);
});

test('prompts only for missing arguments and accepts redirected answers', async t => {
  const root = await fixture(t, [[['meeting notes.txt'], '']]);
  const expected = [path.join(root, 'meeting notes.txt')];
  const typePrompt = 'Search type (1 = content, 2 = name): ';

  const textOnly = run(root, ['meeting notes'], '2\n');
  assert.equal(textOnly.stderr, typePrompt);
  assert.deepEqual(matches(textOnly), expected);

  const typeOnly = run(root, ['name'], 'meeting notes\n');
  assert.equal(typeOnly.stderr, 'Search text: ');
  assert.deepEqual(matches(typeOnly), expected);

  const neither = run(root, [], 'meeting notes\ninvalid\nname\n');
  assert.equal(neither.stderr, 'Search text: ' + typePrompt.repeat(2));
  assert.deepEqual(matches(neither), expected);
});

test('accepts 1 for content and 2 for name without prompting', async t => {
  const root = await fixture(t, [
    [['content.txt'], 'meeting notes'],
    [['meeting notes.txt'], ''],
    [['meeting notes folder', 'other.txt'], ''],
  ]);
  const content = run(root, ['1', 'meeting notes']);
  const name = run(root, ['2', 'meeting notes']);
  assert.equal(content.stderr + name.stderr, '');
  assert.deepEqual(matches(content), [path.join(root, 'content.txt')]);
  assert.deepEqual(matches(name), [
    path.join(root, 'meeting notes.txt'),
    path.join(root, 'meeting notes folder'),
  ]);
});

test('renders bright yellow file links and bright cyan folder links only in a terminal', () => {
  const file = path.join(installDir, 'meeting #100%.txt');
  const rendered = formatMatch(file, true, false);
  const prefix = '\x1b[93m\x1b]8;;';
  const separator = '\x1b\\';
  const [url, label, reset] = rendered.slice(prefix.length).split(separator);
  assert.ok(rendered.startsWith(prefix));
  assert.match(url, /^file:\/\/.*meeting%20%23100%25\.txt$/);
  assert.equal(fileURLToPath(url), file);
  assert.equal(label, `${file}\x1b]8;;`);
  assert.equal(reset, '\x1b[0m');
  assert.equal(formatMatch(file, false, false), file);

  const folder = path.join(installDir, 'meeting #100%');
  const folderPrefix = '\x1b[96m\x1b]8;;';
  const folderLink = formatMatch(folder, true, true);
  assert.ok(folderLink.startsWith(folderPrefix));
  assert.equal(fileURLToPath(folderLink.slice(folderPrefix.length).split(separator)[0]), folder);
  assert.equal(formatMatch(folder, false, true), folder);
});

test('finds the launcher on PATH and searches the calling folder', {
  skip: process.platform !== 'win32',
}, async t => {
  const root = await fixture(t, [[['meeting notes.txt'], '']]);
  const env = { ...process.env };
  const pathKey = Object.keys(env).find(key => key.toLowerCase() === 'path') || 'Path';
  env[pathKey] = `${installDir};${env[pathKey] || ''}`;
  const result = spawnSync(process.env.ComSpec || 'cmd.exe', [
    '/d', '/c', 'search-task-file "file name" "meeting notes"',
  ], {
    cwd: root, env, encoding: 'utf8', timeout: 5000, windowsVerbatimArguments: true,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.deepEqual(matches(result), [path.join(root, 'meeting notes.txt')]);
});
