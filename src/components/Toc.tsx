import { useEffect, useState } from 'react';

interface TocItem {
  id: string;
  text: string;
  level: number;
}

/** "On this page" rail built from the rendered article (h2/h3) with scroll-spy. */
export function Toc({ contentKey }: { contentKey: string }) {
  const [items, setItems] = useState<TocItem[]>([]);
  const [active, setActive] = useState<string>('');

  useEffect(() => {
    const t = setTimeout(() => {
      const nodes = Array.from(document.querySelectorAll<HTMLElement>('.markdown-body h2[id], .markdown-body h3[id]'));
      setItems(
        nodes.map((n) => ({
          id: n.id,
          text: n.textContent?.trim() ?? '',
          level: n.tagName === 'H2' ? 2 : 3,
        })),
      );
      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible[0]) setActive(visible[0].target.id);
        },
        { rootMargin: '-72px 0px -65% 0px' },
      );
      nodes.forEach((n) => io.observe(n));
      cleanup = () => io.disconnect();
    }, 60);
    let cleanup = () => {};
    return () => {
      clearTimeout(t);
      cleanup();
    };
  }, [contentKey]);

  if (items.length < 2) return null;

  return (
    <nav className="toc" aria-label="On this page">
      <p className="toc__label">On this page</p>
      <ul>
        {items.map((it) => (
          <li key={it.id} className={`toc__item toc__item--l${it.level}${active === it.id ? ' is-active' : ''}`}>
            <a
              href={`#${it.id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(it.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                history.replaceState(null, '', `#${it.id}`);
                setActive(it.id);
              }}
            >
              {it.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
