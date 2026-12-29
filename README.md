# search-task-file

A dependency-free Node.js CLI that searches the current working directory and its subfolders. Install Node.js 18 or later and add the folder containing `search-task-file.cmd` to your Windows `PATH`. Keep the launcher next to the `src` folder. There is no package installation step.

```cmd
cd /d "D:\My Tasks"
search-task-file 2 "meeting notes"
search-task-file 1 "action items"
```

Use `1` for `content` or `2` for `name`, including at the interactive prompt. The type can also be spelled `"file name"` or `"file content"`. The CLI prompts only for missing arguments, asking for search text before the type when both are missing. Quote a search string that contains spaces. Matches are literal and case-sensitive. Name searches match both files and folders; content searches match only files. Each match is printed once as a full path.

In an interactive terminal, file matches appear in bright yellow and folder matches in bright cyan. Both are clickable `file://` links in terminals that support local file hyperlinks; use the terminal's link gesture (often Ctrl+click). Redirected output contains plain paths.

Each folder's entries are visited in reverse filename order, ignoring case for sorting. The search gives each active folder one turn per round, so it can descend before finishing the parent without exhausting an entire branch first. It skips `.git`, `.svn`, `.hg`, `node_modules`, symlinks, and common binary extensions in both modes. Edit `skippedFolders` and `skippedExtensions` in [`src/skip.js`](src/skip.js) to customize the lists. Use lowercase names and include the leading dot on file extensions.

Content search reads UTF-8. Files of 8 MiB or more are streamed one at a time in a separate queue, so the main search can keep scanning smaller files. Large-file matches can appear out of traversal order. Unreadable files or folders are reported to stderr and skipped.

Content search does not take exclusive file locks. You can keep editing while it runs, but a file changed during a scan may produce results based on the earlier contents.

Run the tests with `node --test`.
