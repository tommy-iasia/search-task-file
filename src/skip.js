'use strict';

const { extname } = require('node:path');

const skippedFolders = new Set(['.git', '.svn', '.hg', 'node_modules']);
const skippedExtensions = new Set([
  '.7z', '.avi', '.bin', '.bmp', '.class', '.db', '.dll', '.doc', '.docx',
  '.exe', '.flac', '.gif', '.gz', '.ico', '.jar', '.jpeg', '.jpg', '.mkv',
  '.mov', '.mp3', '.mp4', '.obj', '.ogg', '.pdf', '.png', '.ppt', '.pptx',
  '.rar', '.sqlite', '.tar', '.tif', '.tiff', '.wav', '.webm', '.webp',
  '.woff', '.woff2', '.xls', '.xlsx', '.zip',
]);

function skipFolder(name) {
  return skippedFolders.has(name.toLowerCase());
}

function skipFile(name) {
  return skippedExtensions.has(extname(name).toLowerCase());
}

module.exports = { skipFolder, skipFile };
