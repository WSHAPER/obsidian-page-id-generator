# Obsidian Page ID Generator

An Obsidian plugin that automatically inserts HTML page comment IDs after markdown separators while intelligently skipping YAML frontmatter and avoiding code blocks and tables.

## Overview

This plugin helps you add sequential HTML comment identifiers to your markdown documents, making it easier to reference specific sections or pages. It automatically detects horizontal rules (`---`) in your document and inserts HTML comments like `<!--page:1-->`, `<!--page:2-->`, etc.

## Features

- **Smart Detection**: Automatically finds markdown separators (`---`) after YAML frontmatter
- **Context Awareness**: Avoids inserting IDs inside code blocks, tables, or other special contexts
- **Three Operation Modes**: Create, Update, and Remove page IDs
- **Customizable**: Configure prefix, starting number, and formatting options
- **Idempotent Operations**: Safe to run multiple times without duplicating IDs

## Installation

### Manual Installation

1. Download or clone this repository
2. Copy the plugin folder to your vault's `.obsidian/plugins/` directory
3. Enable the plugin in Obsidian's Community Plugins settings

### Building from Source

```bash
cd obsidian-page-id-generator
npm install
npm run build
```

## Usage

**IMPORTANT**: Commands only appear in the Command Palette when you have a **markdown file open and active**.

The plugin provides three commands accessible through the Command Palette (`Ctrl/Cmd + P`):

### 📝 Step-by-Step Usage:

1. **Open a markdown file** (`.md`) in your Obsidian vault
2. **Click inside the editor** to make it active
3. **Open Command Palette** with `Ctrl+P` (Windows/Linux) or `Cmd+P` (Mac)
4. **Search for "Page ID"** or type the full command name

### 🎯 Available Commands:

#### 1. **Page ID Generator: Create Page IDs**
- **Function**: Adds page IDs only where they're missing (idempotent)
- **Use Case**: Initial setup or adding IDs to new separators
- **Safe to run multiple times**

#### 2. **Page ID Generator: Update Page IDs**
- **Function**: Refreshes all page IDs with sequential numbering
- **Use Case**: After reordering content or when numbering gets out of sync
- **Removes old IDs and creates fresh sequential ones**

#### 3. **Page ID Generator: Remove Page IDs**
- **Function**: Removes all page ID comments from the document
- **Use Case**: Cleaning up or changing approach
- **Uses strict RegEx matching for safe removal**

### 🚨 Troubleshooting

If commands don't appear in the Command Palette:
- ✅ Ensure a markdown file is open and active
- ✅ Make sure the plugin is enabled in Settings → Community Plugins
- ✅ Try restarting Obsidian
- ✅ See [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for detailed help

## Examples

### Before Processing

```markdown
---
title: My Document
author: John Doe
---

# Introduction

This is the introduction section.

---

# Chapter 1

This is the first chapter.

---

# Chapter 2

This is the second chapter.

---
```

### After Running "Create Page IDs"

```markdown
---
title: My Document
author: John Doe
---

# Introduction

This is the introduction section.

---
<!--page:1-->

# Chapter 1

This is the first chapter.

---
<!--page:2-->

# Chapter 2

This is the second chapter.

---
<!--page:3-->
```

## Smart Context Handling

The plugin intelligently avoids inserting page IDs in inappropriate contexts:

### Code Blocks (Ignored)
````markdown
```javascript
// This separator won't get a page ID
---
const example = "code";
```
````

### Tables (Ignored)
```markdown
| Column 1 | Column 2 |
|----------|----------|
| Data     | Data     |
```

### YAML Frontmatter (Correctly Skipped)
```markdown
---
title: Document Title
tags: [example, demo]
---

# Content starts here...

---  ← This separator will get <!--page:1-->

# More content

---  ← This separator will get <!--page:2-->
```

**Important**: The plugin completely ignores frontmatter delimiters and only processes separators in the actual document content.

## Configuration

Access plugin settings through `Settings > Community Plugins > Page ID Generator`:

### Page ID Prefix
- **Default**: `page`
- **Description**: The prefix used in HTML comments
- **Example**: `page` creates `<!--page:1-->`, `section` creates `<!--section:1-->`

### Insert Blank Line
- **Default**: `true`
- **Description**: Add a blank line before the page ID comment for better readability

### Starting Number
- **Default**: `1`
- **Description**: The number to start counting from
- **Example**: Set to `0` for zero-based indexing

## Technical Details

### Dependencies
- **gray-matter**: For robust YAML frontmatter parsing
- **Obsidian API**: For editor integration and command registration

### Architecture
- Uses the Editor API for real-time changes with automatic undo support
- Implements idempotent operations for safe repeated execution
- Processes documents in reverse order to maintain line positions during insertion

### Performance
- Optimized for large documents with chunked processing
- Minimal memory footprint using efficient string operations
- Fast separator detection with context-aware parsing

## Development

### Project Structure
```
obsidian-page-id-generator/
├── main.ts              # Main plugin logic
├── manifest.json        # Plugin metadata
├── package.json         # Dependencies and scripts
├── tsconfig.json        # TypeScript configuration
└── README.md           # This file
```

### Building
```bash
npm install       # Install dependencies
npm run dev       # Development build with watch
npm run build     # Production build
```

### Testing
Test the plugin with various document structures:
- Documents with YAML frontmatter
- Documents without frontmatter
- Documents with code blocks
- Documents with tables
- Large documents (10,000+ lines)

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

- **Issues**: Report bugs or request features through GitHub issues
- **Documentation**: Check the Obsidian Plugin Development documentation
- **Community**: Join the Obsidian Discord for plugin development discussion

## Changelog

### v1.0.0
- Initial release
- Three core commands: Create, Update, Remove
- Smart context detection for code blocks and tables
- YAML frontmatter handling with gray-matter
- Configurable settings panel
- Comprehensive error handling and user feedback

---

**Note**: This plugin modifies your markdown files. While it's designed to be safe and includes undo support through Obsidian's editor API, consider backing up important documents before first use.
