import { ArrowUpRight, Clock, GitBranch, Pin } from 'lucide-react';
import type { TreeNode } from '../types/tree';
import { BUSINESSES, BUSINESS_IDS } from '../lib/business';
import { statsFor, prettyName } from '../lib/tree';
import { plural, relativeTime } from '../lib/format';
import { getRecentPaths } from '../lib/offline';
import { pathToUrl } from '../lib/paths';
import { useActivity } from '../hooks/useActivity';
import { BUSINESS_ICONS, FileTreeIcon } from '../components/TreeIcons';
import { SkeletonRows, StatusBadge } from '../components/States';

const PINNED = ['cash-flow.md', 'HOW-IT-WORKS.md', 'AGENTS.md', 'LINKING.md', 'README.md'];

export function HomeView({
  tree,
  loading,
  fetchedAt,
  refreshKey,
  onOpen,
}: {
  tree: TreeNode[];
  loading: boolean;
  fetchedAt: string | null;
  refreshKey: number;
  onOpen: (path: string) => void;
}) {
  const businesses = BUSINESS_IDS.map((id) => ({ meta: BUSINESSES[id], node: tree.find((n) => n.path === id) })).filter(
    (b) => b.node || loading,
  );
  const activity = useActivity(['', ...BUSINESS_IDS], refreshKey);
  const all = statsFor(tree);
  const rootFiles = new Set(tree.filter((n) => n.type === 'file').map((n) => n.path));
  const pinned = PINNED.filter((p) => rootFiles.has(p));
  const allPaths = new Set<string>();
  const walk = (l: TreeNode[]) => l.forEach((n) => (n.type === 'file' ? allPaths.add(n.path) : walk(n.children ?? [])));
  walk(tree);
  const recent = getRecentPaths().filter((p) => allPaths.has(p) && !pinned.includes(p)).slice(0, 6);
  const repoUpdated = relativeTime(activity['']?.date);

  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    onOpen(path);
  };

  return (
    <div className="view home">
      <header className="home__hero">
        <p className="eyebrow">
          <GitBranch size={13} strokeWidth={2} /> abdelrahmangasser555/business · main
        </p>
        <h1 className="home__title">Business brain</h1>
        <p className="home__lede">Every fact about the five businesses, one note per fact — read live from GitHub.</p>
        <div className="home__stats">
          {loading && tree.length === 0 ? (
            <StatusBadge tone="yellow">Syncing library</StatusBadge>
          ) : (
            <>
              <span className="stat"><strong>{BUSINESS_IDS.length}</strong> businesses</span>
              <span className="stat"><strong>{all.notes.toLocaleString()}</strong> notes</span>
              <span className="stat"><strong>{all.documents.toLocaleString()}</strong> documents</span>
              {loading ? (
                <StatusBadge tone="yellow">Syncing</StatusBadge>
              ) : (
                <StatusBadge tone="grey" still title={fetchedAt ? `Fetched ${new Date(fetchedAt).toLocaleTimeString()}` : undefined}>
                  {repoUpdated ? `Last commit ${repoUpdated}` : 'Live'}
                </StatusBadge>
              )}
            </>
          )}
        </div>
      </header>

      <section className="section">
        <h2 className="section__title">Businesses</h2>
        {tree.length === 0 && loading ? (
          <SkeletonRows rows={5} />
        ) : (
          <ul className="biz-grid">
            {businesses.map(({ meta, node }) => {
              const Icon = BUSINESS_ICONS[meta.id];
              const s = statsFor(node?.children);
              const updated = relativeTime(activity[meta.id]?.date);
              return (
                <li key={meta.id}>
                  <a href={pathToUrl(meta.id)} className="biz-card" onClick={go(meta.id)}>
                    <span className="biz-card__icon">
                      <Icon size={18} strokeWidth={1.75} />
                    </span>
                    <span className="biz-card__body">
                      <span className="biz-card__name">{meta.name}</span>
                      <span className="biz-card__tagline">{meta.tagline}</span>
                    </span>
                    <span className="biz-card__meta">
                      <span>{plural(s.notes, 'note')}{s.documents ? ` · ${plural(s.documents, 'doc')}` : ''}</span>
                      <span className="biz-card__updated">{updated ? updated : '\u00a0'}</span>
                    </span>
                    <ArrowUpRight size={15} strokeWidth={2} className="biz-card__arrow" aria-hidden />
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="home__columns">
        {pinned.length > 0 && (
          <section className="section">
            <h2 className="section__title">
              <Pin size={13} strokeWidth={2} /> Pinned
            </h2>
            <ul className="list">
              {pinned.map((p) => (
                <li key={p}>
                  <a href={pathToUrl(p)} className="list-row" onClick={go(p)}>
                    <span className="list-row__icon"><FileTreeIcon path={p} /></span>
                    <span className="list-row__name">{prettyName(p)}</span>
                    <span className="list-row__meta">{p}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {recent.length > 0 && (
          <section className="section">
            <h2 className="section__title">
              <Clock size={13} strokeWidth={2} /> Recently opened
            </h2>
            <ul className="list">
              {recent.map((p) => {
                const name = p.split('/').pop() ?? p;
                return (
                  <li key={p}>
                    <a href={pathToUrl(p)} className="list-row" onClick={go(p)}>
                      <span className="list-row__icon"><FileTreeIcon path={p} /></span>
                      <span className="list-row__name">{prettyName(name)}</span>
                      <span className="list-row__meta">{p.slice(0, p.length - name.length - 1)}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
