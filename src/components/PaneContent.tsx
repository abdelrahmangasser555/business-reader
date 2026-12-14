import { useMemo } from 'react';
import type { TreeNode } from '../types/tree';
import { findNode } from '../lib/tree';
import { HomeView } from '../views/HomeView';
import { FolderView } from '../views/FolderView';
import { FileView } from '../views/FileView';
import { ErrorState, SkeletonRows } from './States';
import { usePane } from './PaneContext';

interface PaneContentProps {
  path: string;
  tree: TreeNode[];
  treeLoading: boolean;
  treeError: string | null;
  fetchedAt: string | null;
  refreshKey: number;
  onRetryTree: () => void;
}

export function PaneContent({ path, tree, treeLoading, treeError, fetchedAt, refreshKey, onRetryTree }: PaneContentProps) {
  const pane = usePane();
  const node = useMemo(() => findNode(tree, path), [tree, path]);
  const last = path.split('/').pop() ?? '';
  const looksLikeFile = /\.[a-z0-9]{1,5}$/i.test(last);
  const isDir = node ? node.type === 'dir' : !looksLikeFile;
  const exists = tree.length === 0 ? null : Boolean(node);
  const open = (p: string) => pane.open(p);

  if (!path) {
    return <HomeView tree={tree} loading={treeLoading} fetchedAt={fetchedAt} refreshKey={refreshKey} onOpen={open} />;
  }
  if (isDir) {
    if (node) return <FolderView node={node} refreshKey={refreshKey} onOpen={open} />;
    return (
      <div className="view">
        {treeError ? <ErrorState message={treeError} onRetry={onRetryTree} /> : treeLoading ? <SkeletonRows rows={8} /> : <ErrorState message={`No folder at ${path}`} />}
      </div>
    );
  }
  return <FileView filePath={path} hash={pane.hash} size={node?.size} refreshKey={refreshKey} exists={exists} />;
}

