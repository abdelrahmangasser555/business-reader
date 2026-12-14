import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { TreeNode } from '../types/tree';
import { pathToUrl } from '../lib/paths';
import { formatFileSize } from '../lib/fileKinds';
import { FileTreeIcon, FolderTreeIcon, TreeChevron } from './TreeIcons';

interface FileTreeProps {
  tree: TreeNode[];
  activePath?: string;
  search: string;
  onSearchChange: (v: string) => void;
  onSelectFile: (path: string) => void;
}

function parentPaths(filePath: string): string[] {
  const parts = filePath.split('/');
  if (parts.length <= 1) return [];
  const out: string[] = [];
  for (let i = 1; i < parts.length; i++) {
    out.push(parts.slice(0, i).join('/'));
  }
  return out;
}

function matchesSearch(node: TreeNode, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  if (node.name.toLowerCase().includes(q)) return true;
  if (node.children?.some((c) => matchesSearch(c, q))) return true;
  return false;
}

function TreeNodeRow({
  node,
  depth,
  activePath,
  expanded,
  toggle,
  onSelectFile,
  search,
}: {
  node: TreeNode;
  depth: number;
  activePath?: string;
  expanded: Set<string>;
  toggle: (path: string) => void;
  onSelectFile: (path: string) => void;
  search: string;
}) {
  if (!matchesSearch(node, search)) return null;

  const isDir = node.type === 'dir';
  const isOpen = expanded.has(node.path) || Boolean(search);
  const isActive = node.path === activePath;
  const pad = 0.45 + depth * 0.55;

  return (
    <li className={`file-tree__item${isDir && isOpen ? ' file-tree__item--open' : ''}`}>
      {isDir ? (
        <button
          type="button"
          className="file-tree__row"
          style={{ paddingLeft: `${pad}rem` }}
          onClick={() => toggle(node.path)}
          aria-expanded={isOpen}
        >
          <TreeChevron open={isOpen} />
          <FolderTreeIcon name={node.name} open={isOpen} />
          <span className="file-tree__label">{node.name}</span>
        </button>
      ) : (
        <a
          href={pathToUrl(node.path)}
          className={`file-tree__row${isActive ? ' active' : ''}`}
          style={{ paddingLeft: `${pad + 0.95}rem` }}
          onClick={(e) => {
            e.preventDefault();
            onSelectFile(node.path);
          }}
        >
          <FileTreeIcon path={node.path} />
          <span className="file-tree__label">{node.name}</span>
          {node.size != null && (
            <span className="file-tree__size">{formatFileSize(node.size)}</span>
          )}
        </a>
      )}
      {isDir && isOpen && node.children && (
        <ul className="file-tree__children">
          {node.children.map((child) => (
            <TreeNodeRow
              key={child.path}
              node={child}
              depth={depth + 1}
              activePath={activePath}
              expanded={expanded}
              toggle={toggle}
              onSelectFile={onSelectFile}
              search={search}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function FileTree({
  tree,
  activePath,
  search,
  onSearchChange,
  onSelectFile,
}: FileTreeProps) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!activePath) return;
    const parents = parentPaths(activePath);
    if (parents.length === 0) return;
    setExpanded((prev) => {
      const next = new Set(prev);
      for (const p of parents) next.add(p);
      return next;
    });
  }, [activePath]);

  const toggle = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const filteredTree = useMemo(() => tree, [tree]);

  return (
    <div className="file-tree">
      <div className="file-tree__search-wrap">
        <Search size={16} className="file-tree__search-icon" aria-hidden />
        <input
          type="search"
          className="file-tree__search"
          placeholder="Search files…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Search files by name"
        />
      </div>
      <nav className="file-tree__nav" aria-label="Repository files">
        <ul className="file-tree__root">
          {filteredTree.map((node) => (
            <TreeNodeRow
              key={node.path}
              node={node}
              depth={0}
              activePath={activePath}
              expanded={expanded}
              toggle={toggle}
              onSelectFile={onSelectFile}
              search={search}
            />
          ))}
        </ul>
      </nav>
    </div>
  );
}