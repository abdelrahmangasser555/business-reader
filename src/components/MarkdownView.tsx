import { Children, cloneElement, isValidElement, useEffect, useMemo, type ReactElement, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { usePaneOptional } from './PaneContext';
import { Link2 } from 'lucide-react';
import { MermaidBlock } from './MermaidBlock';
import { CodeBlock } from './CodeBlock';
import { pathToUrl, resolveMarkdownHref, isReadableFilePath, slugifyHeading } from '../lib/paths';
import { scrollToIn } from '../lib/stack';
import { rawFileUrl } from '../lib/rawUrl';

const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    input: [...(defaultSchema.attributes?.input ?? []), 'type', 'checked', 'disabled'],
    span: [...(defaultSchema.attributes?.span ?? []), 'className', 'class'],
    code: [...(defaultSchema.attributes?.code ?? []), 'className'],
    li: [...(defaultSchema.attributes?.li ?? []), 'className'],
    ul: [...(defaultSchema.attributes?.ul ?? []), 'className'],
  },
};

interface MarkdownViewProps {
  content: string;
  filePath: string;
  hash?: string;
}

export interface Frontmatter {
  entries: [string, string][];
  body: string;
}

export function splitFrontmatter(content: string): Frontmatter {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(content);
  if (!m) return { entries: [], body: content };
  const entries: [string, string][] = [];
  for (const line of m[1]!.split(/\r?\n/)) {
    const kv = /^([\w-]+):\s*(.*)$/.exec(line);
    if (kv && kv[2]) entries.push([kv[1]!, kv[2]!.replace(/^["']|["']$/g, '')]);
  }
  return { entries, body: content.slice(m[0].length) };
}

/** Supports `## Title {#custom-id}` (kramdown/pandoc style): strips the marker and returns the id. */
function headingParts(children: ReactNode): { id: string; children: ReactNode } {
  const arr = Children.toArray(children);
  const last = arr[arr.length - 1];
  if (typeof last === 'string') {
    const m = /\s*\{#([\w-]+)\}\s*$/.exec(last);
    if (m) {
      const trimmed = last.slice(0, m.index);
      return { id: m[1]!, children: [...arr.slice(0, -1), trimmed] };
    }
  }
  return { id: slugifyHeading(flattenText(children)), children };
}

function flattenText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  if (isValidElement(node)) return flattenText((node.props as { children?: ReactNode }).children);
  return '';
}

function makeHeading(Tag: 'h1' | 'h2' | 'h3' | 'h4') {
  return function Heading({ children, node: _node, ...props }: { children?: ReactNode; node?: unknown }) {
    const { id, children: kids } = headingParts(children);
    return (
      <Tag id={id} {...props}>
        {kids}
        {Tag !== 'h1' && (
          <a className="heading-anchor" href={`#${id}`} aria-label="Link to this section">
            <Link2 size={14} strokeWidth={2} />
          </a>
        )}
      </Tag>
    );
  };
}

export function MarkdownView({ content, filePath, hash }: MarkdownViewProps) {
  const pane = usePaneOptional();
  const { entries, body } = useMemo(() => splitFrontmatter(content), [content]);

  useEffect(() => {
    if (!hash) return;
    const scope = pane?.paneRef.current ?? document;
    const el = scope.querySelector<HTMLElement>('#' + CSS.escape(hash));
    const scroller = pane?.paneRef.current?.querySelector<HTMLElement>('.pane__scroll');
    if (el && scroller) scrollToIn(scroller, el);
    else el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, hash]);

  const components = useMemo<Components>(
    () => ({
      a({ href, children, node: _node, ...props }) {
        if (href?.startsWith('#')) {
          return (
            <a
              href={href}
              onClick={(e) => {
                e.preventDefault();
                const id = href.slice(1);
                const scroller = pane?.paneRef.current?.querySelector<HTMLElement>('.pane__scroll');
                const el = (pane?.paneRef.current ?? document).querySelector<HTMLElement>('#' + CSS.escape(id));
                if (el && scroller) scrollToIn(scroller, el);
                pane?.replaceHash(id);
              }}
              {...props}
            >
              {children}
            </a>
          );
        }
        const resolved = href ? resolveMarkdownHref(filePath, href) : null;
        if (resolved) {
          const isFile = isReadableFilePath(resolved.path);
          const target = resolved.path.replace(/\/$/, '');
          const url = (target ? pathToUrl(target) : '/') + (resolved.hash ? `#${resolved.hash}` : '');
          return (
            <a
              href={url}
              className={isFile && !/\.md$/i.test(resolved.path) ? 'file-link' : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                pane?.open(target, resolved.hash);
              }}
              {...props}
            >
              {children}
            </a>
          );
        }
        return (
          <a href={href} target="_blank" rel="noopener noreferrer" className="external-link" {...props}>
            {children}
          </a>
        );
      },
      img({ src, alt, node: _node, ...props }) {
        const s = typeof src === 'string' ? src : '';
        const resolved = s ? resolveMarkdownHref(filePath, s) : null;
        return <img src={resolved ? rawFileUrl(resolved.path) : s} alt={alt ?? ''} loading="lazy" {...props} />;
      },
      h1: makeHeading('h1'),
      h2: makeHeading('h2'),
      h3: makeHeading('h3'),
      h4: makeHeading('h4'),
      table({ children, node: _node, ...props }) {
        return (
          <div className="table-wrap">
            <table {...props}>{children}</table>
          </div>
        );
      },
      code({ className, children, node: _node, ...props }) {
        return (
          <code className={className} {...props}>
            {children}
          </code>
        );
      },
      pre({ children }) {
        const child = Children.toArray(children)[0];
        if (isValidElement(child)) {
          const el = child as ReactElement<{ className?: string; children?: ReactNode }>;
          const lang = /language-([\w-]+)/.exec(el.props.className ?? '')?.[1];
          const text = flattenText(el.props.children).replace(/\n$/, '');
          if (lang === 'mermaid') return <MermaidBlock code={text} />;
          return (
            <CodeBlock lang={lang} text={text}>
              {cloneElement(el)}
            </CodeBlock>
          );
        }
        return <pre>{children}</pre>;
      },
    }),
    [filePath, pane],
  );

  return (
    <article className="markdown-body">
      {entries.length > 0 && (
        <dl className="frontmatter">
          {entries.map(([k, v]) => (
            <div key={k} className="frontmatter__row">
              <dt>{k.replace(/[-_]/g, ' ')}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
        components={components}
      >
        {body}
      </ReactMarkdown>
    </article>
  );
}
