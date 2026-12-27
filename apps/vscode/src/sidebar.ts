/** The view in the activity bar: interviews to go on with, and the site's problems by topic. */

import { type Entry, topics } from '@ipp/practice/library';
import * as vscode from 'vscode';

export interface SidebarData {
  /** Newest first. */
  unfinished: { id: string; title: string; description: string }[];
  /** Null when there is no list on this machine. */
  problems: Entry[] | null;
}

type Node =
  | { type: 'continue' }
  | { type: 'interview'; id: string; title: string; description: string }
  | { type: 'topic'; label: string; entries: Entry[] }
  | { type: 'problem'; topic: string; entry: Entry };

const MARK = { solved: 'pass-filled', attempted: 'circle-large-outline', new: 'circle-outline' };

export class Sidebar implements vscode.TreeDataProvider<Node> {
  private readonly changes = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.changes.event;
  private data: Promise<SidebarData> | null = null;

  constructor(private readonly load: () => Promise<SidebarData>) {}

  refresh(): void {
    this.data = null;
    this.changes.fire();
  }

  async getChildren(node?: Node): Promise<Node[]> {
    this.data ??= this.load();
    const { unfinished, problems } = await this.data;
    if (!node)
      return [
        ...(unfinished.length ? [{ type: 'continue' as const }] : []),
        ...topics(problems ?? []).map((t) => ({ type: 'topic' as const, ...t })),
      ];
    if (node.type === 'continue') return unfinished.map((i) => ({ type: 'interview', ...i }));
    if (node.type === 'topic')
      return node.entries.map((entry) => ({ type: 'problem', topic: node.label, entry }));
    return [];
  }

  getTreeItem(node: Node): vscode.TreeItem {
    const { Collapsed, Expanded } = vscode.TreeItemCollapsibleState;
    switch (node.type) {
      case 'continue':
        return new vscode.TreeItem('Continue', Expanded);
      case 'interview': {
        const item = new vscode.TreeItem(node.title);
        item.id = node.id;
        item.description = node.description;
        item.iconPath = new vscode.ThemeIcon('debug-continue');
        item.command = {
          title: 'Continue',
          command: 'interviewpp.openInterview',
          arguments: [node.id],
        };
        return item;
      }
      case 'topic': {
        const item = new vscode.TreeItem(node.label, Collapsed);
        const solved = node.entries.filter((e) => e.status === 'solved').length;
        item.id = node.label;
        item.description = `${solved} of ${node.entries.length} solved`;
        return item;
      }
      case 'problem': {
        const { entry, topic } = node;
        const item = new vscode.TreeItem(entry.title);
        // A problem is listed under each of its topics.
        item.id = `${topic}/${entry.slug}`;
        item.description = entry.difficulty;
        item.iconPath = new vscode.ThemeIcon(MARK[entry.status]);
        item.tooltip = `${entry.title}: ${entry.status}`;
        item.command = {
          title: 'Open',
          command: 'interviewpp.openProblem',
          arguments: [entry.slug],
        };
        return item;
      }
    }
  }
}
