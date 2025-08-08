import { App, Editor, MarkdownView, Notice, Plugin, PluginSettingTab, Setting } from 'obsidian';
import matter from 'gray-matter';

interface PageIdSettings {
	pageIdPrefix: string;
	insertBlankLine: boolean;
	startNumber: number;
}

const DEFAULT_SETTINGS: PageIdSettings = {
	pageIdPrefix: 'page',
	insertBlankLine: true,
	startNumber: 1
}

interface ProcessedDoc {
	frontmatter: any;
	body: string;
	frontmatterEnd: number;
	frontmatterStartLine: number;
	frontmatterEndLine: number;
}

export default class PageIdGeneratorPlugin extends Plugin {
	settings: PageIdSettings;

	async onload() {
		console.log('Loading Page ID Generator plugin...');
		
		await this.loadSettings();
		console.log('Settings loaded:', this.settings);

		// Register commands with proper naming for command palette
		console.log('Registering commands...');

		// Command 1: Create Page IDs
		this.addCommand({
			id: 'page-id-generator-create',
			name: 'Create Page IDs',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				console.log('Create Page IDs command executed');
				this.createPageIds(editor);
			}
		});

		// Command 2: Update Page IDs  
		this.addCommand({
			id: 'page-id-generator-update', 
			name: 'Update Page IDs',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				console.log('Update Page IDs command executed');
				this.updatePageIds(editor);
			}
		});

		// Command 3: Remove Page IDs
		this.addCommand({
			id: 'page-id-generator-remove',
			name: 'Remove Page IDs',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				console.log('Remove Page IDs command executed');
				this.removePageIds(editor);
			}
		});

		console.log('Commands registered successfully');

		// Add settings tab
		this.addSettingTab(new PageIdSettingTab(this.app, this));
		
		console.log('Page ID Generator plugin loaded successfully');
	}

	onunload() {
		console.log('Unloading Page ID Generator plugin');
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	/**
	 * Process document content and separate frontmatter from body
	 */
	private processDocument(content: string): ProcessedDoc {
		console.log('=== PROCESSING DOCUMENT ===');
		console.log('Full content:');
		console.log(content);
		console.log('========================');
		
		try {
			const parsed = matter(content);
			console.log('Gray-matter result:', {
				hasData: !!parsed.data,
				hasMatter: !!parsed.matter,
				data: parsed.data,
				matter: parsed.matter,
				contentPreview: parsed.content?.slice(0, 100)
			});
			
			// Check if frontmatter exists - gray-matter might return data without matter field
			if (parsed.data && Object.keys(parsed.data).length > 0) {
				// Find the frontmatter delimiter positions by examining the original content
				const lines = content.split('\n');
				console.log('All lines:', lines.map((line, i) => `${i}: "${line}"`));
				
				let frontmatterStartLine = -1;
				let frontmatterEndLine = -1;
				
				// Look for the first ---
				for (let i = 0; i < lines.length; i++) {
					console.log(`Line ${i}: "${lines[i]}" (trimmed: "${lines[i].trim()}")`);
					if (lines[i].trim() === '---') {
						if (frontmatterStartLine === -1) {
							frontmatterStartLine = i;
							console.log(`Found frontmatter START at line ${i}`);
						} else {
							frontmatterEndLine = i;
							console.log(`Found frontmatter END at line ${i}`);
							break;
						}
					}
				}
				
				console.log(`Frontmatter boundaries: start=${frontmatterStartLine}, end=${frontmatterEndLine}`);
				
				return {
					frontmatter: parsed.data,
					body: parsed.content,
					frontmatterEnd: frontmatterEndLine + 1, // Line after closing ---
					frontmatterStartLine,
					frontmatterEndLine
				};
			} else {
				console.log('No frontmatter detected');
			}
			
			return { 
				frontmatter: null, 
				body: content, 
				frontmatterEnd: 0,
				frontmatterStartLine: -1,
				frontmatterEndLine: -1
			};
		} catch (error) {
			console.warn('Failed to parse frontmatter:', error);
			return { 
				frontmatter: null, 
				body: content, 
				frontmatterEnd: 0,
				frontmatterStartLine: -1,
				frontmatterEndLine: -1
			};
		}
	}

	/**
	 * Find separator lines (---) after frontmatter, avoiding code blocks, tables, and frontmatter delimiters
	 */
	private findSeparators(lines: string[], processed: ProcessedDoc): number[] {
		console.log('=== FINDING SEPARATORS ===');
		console.log('Total lines in document:', lines.length);
		console.log('Processed doc info:', {
			hasFrontmatter: processed.frontmatter !== null,
			frontmatterStartLine: processed.frontmatterStartLine,
			frontmatterEndLine: processed.frontmatterEndLine,
			frontmatterEnd: processed.frontmatterEnd
		});
		console.log('Frontmatter data:', processed.frontmatter);
		
		const separators: number[] = [];
		let inCodeBlock = false;
		let inTable = false;
		
		// Start processing after frontmatter ends
		const startLine = processed.frontmatterEnd;
		console.log(`Starting separator search from line ${startLine} to ${lines.length - 1}`);
		
		for (let i = startLine; i < lines.length; i++) {
			const line = lines[i];
			const trimmedLine = line.trim();
			
			// Extra logging for lines near the end
			const isNearEnd = i >= lines.length - 5;
			if (isNearEnd) {
				console.log(`🔍 END CHECK line ${i}/${lines.length - 1}: "${line}" (trimmed: "${trimmedLine}") length=${line.length}`);
			} else {
				console.log(`Checking line ${i}: "${line}" (trimmed: "${trimmedLine}")`);
			}
			
			// Skip frontmatter delimiter lines entirely
			if (processed.frontmatter !== null && processed.frontmatterStartLine !== -1) {
				if (i === processed.frontmatterStartLine) {
					console.log(`  -> SKIPPING: Frontmatter start delimiter at line ${i}`);
					continue;
				}
				if (i === processed.frontmatterEndLine) {
					console.log(`  -> SKIPPING: Frontmatter end delimiter at line ${i}`);
					continue;
				}
			}
			
			// Track code block boundaries
			if (trimmedLine.match(/^```/)) {
				inCodeBlock = !inCodeBlock;
				console.log(`  -> Code block toggle: ${inCodeBlock ? 'ENTERING' : 'EXITING'}`);
				continue;
			}
			
			// Skip if in code block
			if (inCodeBlock) {
				console.log(`  -> SKIPPING: Inside code block`);
				continue;
			}
			
			// Improved table detection - only detect real Markdown tables
			// Table rows must start and end with pipes: | col1 | col2 |
			// Table separators must have pipes: |-----|------|
			if (trimmedLine.match(/^\|.*\|$/)) {
				if (!inTable) {
					inTable = true;
					console.log(`  -> ENTERING table context`);
				}
			} else if (inTable && trimmedLine.length > 0 && !trimmedLine.match(/^\|.*\|$/)) {
				inTable = false;
				console.log(`  -> EXITING table context`);
			}
			
			// Skip if in table
			if (inTable) {
				console.log(`  -> SKIPPING: Inside table (line: "${trimmedLine.slice(0, 50)}...")`);
				continue;
			}
			
			// Enhanced separator detection with detailed logging
			const isThreeDashes = trimmedLine.match(/^---+\s*$/);
			const hasMinLength = trimmedLine.length >= 3;
			
			if (isNearEnd) {
				console.log(`🔍 END SEPARATOR CHECK line ${i}:`);
				console.log(`  - trimmed: "${trimmedLine}"`);
				console.log(`  - matches /^---+\\s*$/: ${!!isThreeDashes}`);  
				console.log(`  - length >= 3: ${hasMinLength} (actual: ${trimmedLine.length})`);
			}
			
			if (isThreeDashes && hasMinLength) {
				console.log(`  -> ✅ FOUND SEPARATOR at line ${i}${isNearEnd ? ' (NEAR END!)' : ''}`);
				separators.push(i);
			} else {
				if (isNearEnd && trimmedLine.includes('---')) {
					console.log(`  -> ❌ NOT A SEPARATOR (but contains ---): "${trimmedLine}"`);
				} else {
					console.log(`  -> Not a separator`);
				}
			}
		}
		
		console.log('Final separators found:', separators);
		console.log('Last few lines of document:');
		for (let i = Math.max(0, lines.length - 3); i < lines.length; i++) {
			console.log(`  ${i}: "${lines[i]}"`);
		}
		console.log('========================');
		return separators;
	}

	/**
	 * Find existing page ID comments in the document
	 */
	private findExistingPageIds(lines: string[]): Map<number, number> {
		const existingIds = new Map<number, number>();
		const pageIdPattern = new RegExp(`^<!--\\s*${this.settings.pageIdPrefix}:(\\d+)\\s*-->\\s*$`);
		
		for (let i = 0; i < lines.length; i++) {
			const match = lines[i].trim().match(pageIdPattern);
			if (match) {
				const pageNumber = parseInt(match[1]);
				existingIds.set(i, pageNumber);
			}
		}
		
		return existingIds;
	}

	/**
	 * Create page IDs - only adds where missing (idempotent)
	 */
	private createPageIds(editor: Editor): void {
		try {
			console.log('=== STARTING CREATE PAGE IDS ===');
			const content = editor.getValue();
			const lines = content.split('\n');
			const processed = this.processDocument(content);
			
			console.log('Processed document:', { 
				hasFrontmatter: !!processed.frontmatter, 
				frontmatterEnd: processed.frontmatterEnd,
				frontmatterStartLine: processed.frontmatterStartLine,
				frontmatterEndLine: processed.frontmatterEndLine
			});
			
			// Build list of page break positions
			const pageBreakPositions: number[] = [];
			
			// First page break: right after frontmatter ends (or at start if no frontmatter)
			if (processed.frontmatter !== null) {
				// Page 1 goes after frontmatter ending
				pageBreakPositions.push(processed.frontmatterEndLine);
				console.log(`Added page break after frontmatter at line ${processed.frontmatterEndLine}`);
			} else {
				// No frontmatter - page 1 goes at the very start
				pageBreakPositions.push(-1); // Special marker for document start
				console.log('Added page break at document start (no frontmatter)');
			}
			
			// Find additional separators after frontmatter
			const contentSeparators = this.findSeparators(lines, processed);
			console.log('Found content separators at lines:', contentSeparators);
			
			// Add content separators as additional page breaks
			pageBreakPositions.push(...contentSeparators);
			
			console.log('All page break positions:', pageBreakPositions);
			
			if (pageBreakPositions.length === 0) {
				new Notice('ℹ️ No page breaks found in document');
				return;
			}

			const existingIds = this.findExistingPageIds(lines);
			console.log('Existing page IDs:', existingIds);

			let insertCount = 0;

			// Process in reverse order to maintain line positions
			for (let i = pageBreakPositions.length - 1; i >= 0; i--) {
				const breakPosition = pageBreakPositions[i];
				const pageNumber = i + this.settings.startNumber;
				
				let insertLine: number;
				let hasExistingId: boolean;
				
				if (breakPosition === -1) {
					// Special case: insert at document start
					insertLine = 0;
					hasExistingId = existingIds.has(0);
					console.log(`Processing document start, page ${pageNumber}, hasExisting: ${hasExistingId}`);
				} else {
					// Normal case: insert after the separator/frontmatter line
					insertLine = breakPosition;
					hasExistingId = existingIds.has(breakPosition + 1);
					console.log(`Processing break at line ${breakPosition}, page ${pageNumber}, hasExisting: ${hasExistingId}`);
				}
				
				if (!hasExistingId) {
					const pageId = `<!--${this.settings.pageIdPrefix}:${pageNumber}-->`;
					let insertText: string;
					let position: any;
					
					if (breakPosition === -1) {
						// Insert at very beginning of document
						insertText = this.settings.insertBlankLine ? `${pageId}\n` : `${pageId}\n`;
						position = { line: 0, ch: 0 };
						console.log(`📍 INSERTING at document start: "${insertText}"`);
					} else {
						// Insert after the break line
						const breakLine = editor.getLine(breakPosition);
						const isLastLine = breakPosition === lines.length - 1;
						
						insertText = this.settings.insertBlankLine ? `\n${pageId}` : `\n${pageId}`;
						position = { 
							line: breakPosition, 
							ch: breakLine.length 
						};
						
						console.log(`📍 INSERTING after line ${breakPosition}${isLastLine ? ' (LAST LINE!)' : ''}: "${breakLine}"`);
						console.log(`📍 Insert text: "${insertText}" at position ${JSON.stringify(position)}`);
						
						// Special handling for end-of-document separators
						if (isLastLine) {
							console.log(`🔚 END-OF-DOCUMENT separator detected - ensuring proper insertion`);
						}
					}
					
					try {
						editor.replaceRange(insertText, position);
						insertCount++;
						console.log(`✅ Successfully inserted page ID: ${pageId}`);
					} catch (error) {
						console.error(`❌ Failed to insert page ID at position ${JSON.stringify(position)}:`, error);
					}
				}
			}

			if (insertCount > 0) {
				new Notice(`✅ Created ${insertCount} page IDs`);
			} else {
				new Notice('ℹ️ All page breaks already have page IDs');
			}

		} catch (error) {
			console.error('Failed to create page IDs:', error);
			new Notice('❌ Failed to create page IDs. Check console for details.');
		}
	}

	/**
	 * Update page IDs - refreshes existing or adds missing ones
	 */
	private updatePageIds(editor: Editor): void {
		try {
			console.log('Starting updatePageIds...');
			// First remove all existing page IDs, then create new ones
			this.removePageIds(editor, false); // Don't show removal notice
			this.createPageIds(editor);
		} catch (error) {
			console.error('Failed to update page IDs:', error);
			new Notice('❌ Failed to update page IDs. Check console for details.');
		}
	}

	/**
	 * Remove all page IDs from the document  
	 */
	private removePageIds(editor: Editor, showNotice: boolean = true): void {
		try {
			console.log('Starting removePageIds...');
			const content = editor.getValue();
			const lines = content.split('\n');
			const pageIdPattern = new RegExp(`^<!--\\s*${this.settings.pageIdPrefix}:\\d+\\s*-->\\s*$`);
			
			let removeCount = 0;
			
			// Process in reverse order to maintain line positions
			for (let i = lines.length - 1; i >= 0; i--) {
				if (pageIdPattern.test(lines[i].trim())) {
					console.log(`Removing page ID at line ${i}: ${lines[i].trim()}`);
					// Remove the entire line
					const from = { line: i, ch: 0 };
					const to = { line: i + 1, ch: 0 };
					editor.replaceRange('', from, to);
					removeCount++;
				}
			}

			if (showNotice) {
				if (removeCount > 0) {
					new Notice(`✅ Removed ${removeCount} page IDs`);
				} else {
					new Notice('ℹ️ No page IDs found to remove');
				}
			}

		} catch (error) {
			console.error('Failed to remove page IDs:', error);
			if (showNotice) {
				new Notice('❌ Failed to remove page IDs. Check console for details.');
			}
		}
	}
}

class PageIdSettingTab extends PluginSettingTab {
	plugin: PageIdGeneratorPlugin;

	constructor(app: App, plugin: PageIdGeneratorPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;

		containerEl.empty();
		
		containerEl.createEl('h2', {text: 'Page ID Generator Settings'});

		new Setting(containerEl)
			.setName('Page ID Prefix')
			.setDesc('The prefix used in HTML comments (e.g., "page" creates <!--page:1-->)')
			.addText(text => text
				.setPlaceholder('page')
				.setValue(this.plugin.settings.pageIdPrefix)
				.onChange(async (value) => {
					this.plugin.settings.pageIdPrefix = value || 'page';
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Insert blank line')
			.setDesc('Add a blank line before the page ID comment')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.insertBlankLine)
				.onChange(async (value) => {
					this.plugin.settings.insertBlankLine = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Starting number')
			.setDesc('The number to start counting from (default: 1)')
			.addText(text => text
				.setPlaceholder('1')
				.setValue(this.plugin.settings.startNumber.toString())
				.onChange(async (value) => {
					const num = parseInt(value);
					if (!isNaN(num) && num > 0) {
						this.plugin.settings.startNumber = num;
						await this.plugin.saveSettings();
					}
				}));

		// Add testing section
		containerEl.createEl('h3', {text: 'Testing & Debug'});
		
		new Setting(containerEl)
			.setName('Test Commands')
			.setDesc('Check if commands are properly registered')
			.addButton(button => button
				.setButtonText('Log Plugin Status')
				.onClick(() => {
					console.log('Plugin loaded:', !!this.plugin);
					console.log('Plugin settings:', this.plugin.settings);
					new Notice('Check console for plugin status');
				}));

		containerEl.createEl('h3', {text: 'Usage'});
		containerEl.createEl('p', {
			text: 'Commands should appear in the Command Palette as:'
		});
		
		const commandList = containerEl.createEl('ul');
		commandList.createEl('li', {text: 'Page ID Generator: Create Page IDs'});
		commandList.createEl('li', {text: 'Page ID Generator: Update Page IDs'});
		commandList.createEl('li', {text: 'Page ID Generator: Remove Page IDs'});
		
		containerEl.createEl('p', {
			text: 'If commands don\'t appear, make sure you have a markdown file open and try restarting Obsidian.'
		});
		
		containerEl.createEl('p', {
			text: 'The plugin automatically skips YAML frontmatter and avoids inserting IDs inside code blocks or tables.'
		});
	}
}
