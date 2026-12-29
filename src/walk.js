'use strict';

const { readdir } = require('node:fs/promises');
const path = require('node:path');
const { skipFolder, skipFile } = require('./skip');

function compareNames(left, right) {
  const a = left.name.toLowerCase();
  const b = right.name.toLowerCase();
  if (a !== b) return a < b ? 1 : -1;
  if (left.name === right.name) return 0;
  return left.name < right.name ? 1 : -1;
}

async function* walk(root, onError) {
  let round = [{ folder: root, index: 0 }];

  while (round.length) {
    const next = [];
    // Take one entry per folder per round, giving new children the next turn.
    for (const cursor of round) {
      if (!cursor.entries) {
        try {
          cursor.entries = (await readdir(cursor.folder, { withFileTypes: true }))
            .sort(compareNames);
        } catch (error) {
          onError(cursor.folder, error);
          continue;
        }
      }

      const entry = cursor.entries[cursor.index++];
      if (!entry) continue;

      const target = path.join(cursor.folder, entry.name);
      if (entry.isDirectory() && !skipFolder(entry.name)) {
        next.push({ folder: target, index: 0 });
        yield { target, isFolder: true };
      } else if (entry.isFile() && !skipFile(entry.name)) {
        yield { target, isFolder: false };
      }

      if (cursor.index < cursor.entries.length) next.push(cursor);
    }

    round = next;
  }
}

module.exports = { walk };
