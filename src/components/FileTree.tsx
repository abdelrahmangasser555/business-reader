import { memo, useEffect, useState } from 'react';
import type { TreeNode } from '../types/tree';
import { pathToUrl } from '../lib/paths';
import { FileTreeIcon, FolderTreeIcon, TreeChevron } from './TreeIcons';
import { BUSINESSES } from '../lib/business';

interface FileTreeProps {
  tree: TreeNode[];
  activePath?: string;
  onSelectFile: (path: string) => void;
  onSelectFolder: (path: string) => void;
}

function parentPaths(filePath: string): string[] {
  const parts = filePath.split('/');
  const out: string[] = [];
  for (let i = 1; i < parts.length; i++) out.push(parts.slice(0, i).join('/'));
  return out;
}

const EXPANDED_KEY = 'business-reader-tree-expanded';

const Row = memo(function Row({
  node,
  depth,
  activePath,
  expanded,
  toggle,
  onSelectFile,
  onSelectFolder,
}: {
  node: TreeNode;
  depth: number;
  activePath?: string;
  expanded: Set<string>;
  toggle: (path: string, force?: boolean) => void;
  onSelectFile: (path: string) => void;
  onSelectFolder: (path: string) => void;
}) {
  const isDir = node.type === 'dir';
  const isOpen = expanded.has(node.path);
  const isActive = node.path === activePath;
  const style = { '--depth': depth } as React.CSSProperties;

  return (
    <li role="treeitem" aria-expanded={isDir ? isOpen : undefined} aria-selected={isActive}>
      {isDir ? (
        <div className={`tree-row tree-row--dir${isActive ? ' is-active' : ''}`} style={style}>
          <button
            type="button"
            className="tree-row__toggle"
            onClick={() => toggle(node.path)}
            aria-label={isOpen ? `Collapse ${node.name}` : `Expand ${node.name}`}
            tabIndex={-1}
          >
            <TreeChevron open={isOpen} />
          </button>
          <a
            href={pathToUrl(node.path)}
            className="tree-row__link"
            onClick={(e) => {
              e.preventDefault();
              if (!isOpen) toggle(node.path, true);
              onSelectFolder(node.path);
            }}
          >
            <span className="tree-row__icon">
              <FolderTreeIcon name={node.name} open={isOpen} />
            </span>
            <span className="tree-row__label">
              {depth === 0 && node.name in BUSINESSES ? BUSINESSES[node.name as keyof typeof BUSINESSES].name : node.name}
            </span>
          </a>
        </div>
      ) : (
        <a
          href={pathToUrl(node.path)}
          className={`tree-row tree-row--file${isActive ? ' is-active' : ''}`}
          style={style}
          aria-current={isActive ? 'page' : undefined}
          onClick={(e) => {
            e.preventDefault();
            onSelectFile(node.path);
          }}
        >
          <span className="tree-row__icon">
            <FileTreeIcon path={node.path} />
          </span>
          <span className="tree-row__label">{node.name.replace(/\.md$/i, '')}</span>
          {!/\.md$/i.test(node.name) && (
            <span className="tree-row__ext">{node.name.split('.').pop()}</span>
          )}
        </a>
      )}
      {isDir && isOpen && node.children && (
        <ul role="group" className="tree-children" style={style}>
          {node.children.map((child) => (
            <Row
              key={child.path}
              node={child}
              depth={depth + 1}
              activePath={activePath}
              expanded={expanded}
              toggle={toggle}
              onSelectFile={onSelectFile}
              onSelectFolder={onSelectFolder}
            />
          ))}
        </ul>
      )}
    </li>
  );
});

export function FileTree({ tree, activePath, onSelectFile, onSelectFolder }: FileTreeProps) {
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(sessionStorage.getItem(EXPANDED_KEY) ?? '[]') as string[]);
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    sessionStorage.setItem(EXPANDED_KEY, JSON.stringify([...expanded]));
  }, [expanded]);

  useEffect(() => {
    if (!activePath) return;
    const parents = parentPaths(activePath);
    if (parents.length === 0) return;
    setExpanded((prev) => {
      if (parents.every((p) => prev.has(p))) return prev;
      const next = new Set(prev);
      for (const p of parents) next.add(p);
      return next;
    });
  }, [activePath]);

  const toggle = (path: string, force?: boolean) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      const open = force ?? !next.has(path);
      if (open) next.add(path);
      else next.delete(path);
      return next;
    });
  };

  return (
    <nav className="tree" aria-label="Repository files">
      <ul role="tree" className="tree-root">
        {tree.map((node) => (
          <Row
            key={node.path}
            node={node}
            depth={0}
            activePath={activePath}
            expanded={expanded}
            toggle={toggle}
            onSelectFile={onSelectFile}
            onSelectFolder={onSelectFolder}
          />
        ))}
      </ul>
    </nav>
  );
}
