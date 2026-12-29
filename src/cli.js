'use strict';

const readline = require('node:readline');
const { formatMatch } = require('./output');
const { search } = require('./search');

function parseType(value) {
  switch (value?.trim().toLowerCase()) {
    case '2':
    case 'name':
    case 'file name':
      return 'name';
    case '1':
    case 'content':
    case 'file content':
      return 'content';
  }
}

async function promptForMissing(type, text) {
  const consoleInput = readline.createInterface({ input: process.stdin });
  const lines = consoleInput[Symbol.asyncIterator]();

  async function ask(prompt) {
    process.stderr.write(prompt);
    const { value, done } = await lines.next();
    if (done) throw new Error('Input ended before both parameters were provided.');
    return value;
  }

  try {
    while (!text) text = await ask('Search text: ');
    while (!type) type = parseType(await ask('Search type (1 = content, 2 = name): '));
    return [type, text];
  } finally {
    consoleInput.close();
  }
}

async function main(args) {
  const usage = 'Usage: search-task-file [1|2|content|name] ["search text"] (1 = content, 2 = name)';
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
    console.log(usage);
    return;
  }
  if (args.length > 2) throw new Error(usage);

  let [rawType, text] = args;
  let type = parseType(rawType);
  if (rawType?.trim() && !type) {
    if (args.length > 1) throw new Error(usage);
    text = rawType;
  }
  if (!type || !text) [type, text] = await promptForMissing(type, text);

  const printMatch = (target, isFolder) => console.log(formatMatch(target, process.stdout.isTTY, isFolder));
  const printError = (file, error) => console.error(`Skipped ${file}: ${error.code || error.message}`);
  await search(process.cwd(), type, text, printMatch, printError);
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
