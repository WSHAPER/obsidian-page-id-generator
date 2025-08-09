import {App, Editor, MarkdownView, Notice, Plugin, PluginSettingTab, Setting} from 'obsidian';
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
		await this.loadSettings();
		this.addCommand({
			id: 'page-id-generator-create',
			name: 'Add/Create Page IDs',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				this.createPageIds(editor);
			}
		});
		this.addCommand({
			id: 'page-id-generator-update',
			name: 'Update Page IDs',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				this.updatePageIds(editor);
			}
		});
		this.addCommand({
			id: 'page-id-generator-remove',
			name: 'Remove Page IDs',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				this.removePageIds(editor);
			}
		});
		this.addSettingTab(new PageIdSettingTab(this.app, this));
	}

	onunload() {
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
		try {
			const parsed = matter(content);
			console.log('Gray-matter result:', {
				hasData: !!parsed.data,
				hasMatter: !!parsed.matter,
				data: parsed.data,
				matter: parsed.matter,
				contentPreview: parsed.content?.slice(0, 100)
			});
			if (parsed.data && Object.keys(parsed.data).length > 0) {
				const lines = content.split('\n');
				let frontmatterStartLine = -1;
				let frontmatterEndLine = -1;
				for (let i = 0; i < lines.length; i++) {
					if (lines[i].trim() === '---') {
						if (frontmatterStartLine === -1) {
							frontmatterStartLine = i;
						} else {
							frontmatterEndLine = i;
							break;
						}
					}
				}
				return {
					frontmatter: parsed.data,
					body: parsed.content,
					frontmatterEnd: frontmatterEndLine + 1,
					frontmatterStartLine,
					frontmatterEndLine
				};
			} else {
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
		console.log('Processed doc info:', {
			hasFrontmatter: processed.frontmatter !== null,
			frontmatterStartLine: processed.frontmatterStartLine,
			frontmatterEndLine: processed.frontmatterEndLine,
			frontmatterEnd: processed.frontmatterEnd
		});
		const separators: number[] = [];
		let inCodeBlock = false;
		let inTable = false;
		const startLine = processed.frontmatterEnd;
		for (let i = startLine; i < lines.length; i++) {
			const line = lines[i];
			const trimmedLine = line.trim();
			const isNearEnd = i >= lines.length - 5;
			if (isNearEnd) {
			} else {
			}
			if (processed.frontmatter !== null && processed.frontmatterStartLine !== -1) {
				if (i === processed.frontmatterStartLine) {
					continue;
				}
				if (i === processed.frontmatterEndLine) {
					continue;
				}
			}
			if (trimmedLine.match(/^```/)) {
				inCodeBlock = !inCodeBlock;
				continue;
			}
			if (inCodeBlock) {
				continue;
			}
			if (trimmedLine.match(/^\|.*\|$/)) {
				if (!inTable) {
					inTable = true;
				}
			} else if (inTable && trimmedLine.length > 0 && !trimmedLine.match(/^\|.*\|$/)) {
				inTable = false;
			}
			if (inTable) {
				continue;
			}
			const isThreeDashes = trimmedLine.match(/^---+\s*$/);
			const hasMinLength = trimmedLine.length >= 3;
			if (isNearEnd) {
			}
			if (isThreeDashes && hasMinLength) {
				separators.push(i);
			} else {
				if (isNearEnd && trimmedLine.includes('---')) {
				} else {
				}
			}
		}
		for (let i = Math.max(0, lines.length - 3); i < lines.length; i++) {
		}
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
			const content = editor.getValue();
			const lines = content.split('\n');
			const processed = this.processDocument(content);
			console.log('Processed document:', {
				hasFrontmatter: !!processed.frontmatter,
				frontmatterEnd: processed.frontmatterEnd,
				frontmatterStartLine: processed.frontmatterStartLine,
				frontmatterEndLine: processed.frontmatterEndLine
			});
			const pageBreakPositions: number[] = [];
			if (processed.frontmatter !== null) {
				pageBreakPositions.push(processed.frontmatterEndLine);
			} else {
				pageBreakPositions.push(-1);
			}
			const contentSeparators = this.findSeparators(lines, processed);
			pageBreakPositions.push(...contentSeparators);
			if (pageBreakPositions.length === 0) {
				new Notice('ℹ️ No page breaks found in document');
				return;
			}
			const existingIds = this.findExistingPageIds(lines);
			let insertCount = 0;
			for (let i = pageBreakPositions.length - 1; i >= 0; i--) {
				const breakPosition = pageBreakPositions[i];
				const pageNumber = i + this.settings.startNumber;
				let insertLine: number;
				let hasExistingId: boolean;
				if (breakPosition === -1) {
					insertLine = 0;
					hasExistingId = existingIds.has(0);
				} else {
					insertLine = breakPosition;
					hasExistingId = existingIds.has(breakPosition + 1);
				}
				if (!hasExistingId) {
					const pageId = `<!--${this.settings.pageIdPrefix}:${pageNumber}-->`;
					let insertText: string;
					let position: any;
					if (breakPosition === -1) {
						insertText = this.settings.insertBlankLine ? `${pageId}\n` : `${pageId}\n`;
						position = {line: 0, ch: 0};
					} else {
						const breakLine = editor.getLine(breakPosition);
						const isLastLine = breakPosition === lines.length - 1;
						insertText = this.settings.insertBlankLine ? `\n${pageId}` : `\n${pageId}`;
						position = {
							line: breakPosition,
							ch: breakLine.length
						};
						if (isLastLine) {
						}
					}
					try {
						editor.replaceRange(insertText, position);
						insertCount++;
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
			this.removePageIds(editor, false);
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
			const content = editor.getValue();
			const lines = content.split('\n');
			const pageIdPattern = new RegExp(`^<!--\\s*${this.settings.pageIdPrefix}:\\d+\\s*-->\\s*$`);
			let removeCount = 0;
			for (let i = lines.length - 1; i >= 0; i--) {
				if (pageIdPattern.test(lines[i].trim())) {
					const from = {line: i, ch: 0};
					const to = {line: i + 1, ch: 0};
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
		containerEl.createEl('h3', {text: 'Testing & Debug'});
		new Setting(containerEl)
			.setName('Test Commands')
			.setDesc('Check if commands are properly registered')
			.addButton(button => button
				.setButtonText('Log Plugin Status')
				.onClick(() => {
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
