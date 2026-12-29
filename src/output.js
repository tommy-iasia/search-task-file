'use strict';

const { pathToFileURL } = require('node:url');

function formatMatch(target, interactive, isFolder) {
  if (!interactive) return target;

  const url = pathToFileURL(target).href;
  const label = target.replace(/[\x00-\x1f\x7f-\x9f]/g, '?');
  const color = isFolder ? 96 : 93;
  return `\x1b[${color}m\x1b]8;;${url}\x1b\\${label}\x1b]8;;\x1b\\\x1b[0m`;
}

module.exports = { formatMatch };
