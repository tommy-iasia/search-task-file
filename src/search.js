'use strict';

const { createReadStream } = require('node:fs');
const { stat } = require('node:fs/promises');
const path = require('node:path');
const { walk } = require('./walk');

const largeFileSize = 8 * 1024 * 1024;

async function contains(file, text) {
  const stream = createReadStream(file, { encoding: 'utf8' });
  let first = true;
  let overlap = '';
  for await (const chunk of stream) {
    if (first && chunk.includes('\0')) return false;
    first = false;

    const window = overlap + chunk;
    if (window.includes(text)) return true;
    overlap = text.length > 1 ? window.slice(1 - text.length) : '';
  }
  return false;
}

async function search(root, type, text, onMatch, onError) {
  // Chain large scans so only one streams at a time, independently of the walk.
  let largeFiles = Promise.resolve();

  async function scan(file) {
    try {
      if (await contains(file, text)) onMatch(file, false);
    } catch (error) {
      onError(file, error);
    }
  }

  for await (const { target, isFolder } of walk(root, onError)) {
    if (type === 'name') {
      if (path.basename(target).includes(text)) onMatch(target, isFolder);
      continue;
    }

    if (isFolder) continue;

    let size;
    try {
      ({ size } = await stat(target));
    } catch (error) {
      onError(target, error);
      continue;
    }

    if (size >= largeFileSize) {
      largeFiles = largeFiles.then(() => scan(target));
    } else {
      await scan(target);
    }
  }

  await largeFiles;
}

module.exports = { search };
