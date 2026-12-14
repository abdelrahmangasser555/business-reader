import type { TreeNode } from '../types/tree';
import { fileKindFromPath, type FileKind } from './fileKinds';

export function findNode(tree: TreeNode[], path: string): TreeNode | null {
  if (!path) return null;
  const parts = path.split('/');
  let level: TreeNode[] | undefined = tree;
  let node: TreeNode | null = null;
  for (let i = 0; i < parts.length; i++) {
    const p = parts.slice(0, i + 1).join('/');
    node = level?.find((n) => n.path === p) ?? null;
    if (!node) return null;
    level = node.children;
  }
  return node;
}

export interface TreeStats {
  files: number;
  notes: number;
  documents: number;
  bytes: number;
  byKind: Partial<Record<FileKind, number>>;
}

export function statsFor(nodes: TreeNode[] | undefined): TreeStats {
  const s: TreeStats = { files: 0, notes: 0, documents: 0, bytes: 0, byKind: {} };
  const walk = (list: TreeNode[]) => {
    for (const n of list) {
      if (n.type === 'dir') {
        if (n.children) walk(n.children);
        continue;
      }
      const kind = fileKindFromPath(n.path);
      s.files += 1;
      s.bytes += n.size ?? 0;
      s.byKind[kind] = (s.byKind[kind] ?? 0) + 1;
      if (kind === 'markdown') s.notes += 1;
      else s.documents += 1;
    }
  };
  walk(nodes ?? []);
  return s;
}

export function flattenFiles(nodes: TreeNode[]): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (list: TreeNode[]) => {
    for (const n of list) {
      if (n.type === 'dir') walk(n.children ?? []);
      else out.push(n);
    }
  };
  walk(nodes);
  return out;
}

/** Turn a file or folder name into a readable title. */
export function prettyName(name: string): string {
  const base = name.replace(/\.[a-z0-9]+$/i, '');
  if (/^(README|AGENTS|LINKING|HOW-IT-WORKS)$/.test(base)) {
    return base === 'README'
      ? 'Overview'
      : base
          .toLowerCase()
          .split('-')
          .map((w, i) => (i === 0 ? w[0]!.toUpperCase() + w.slice(1) : w))
          .join(' ');
  }
  if (/^\d{4}-\d{2}(-\d{2})?$/.test(base)) return base;
  const spaced = base.replace(/_/g, ' · ').replace(/(?<=[a-z])-(?=[a-z])/gi, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
