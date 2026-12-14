import { useEffect, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { useNavigate } from 'react-router-dom';
import { MermaidBlock } from './MermaidBlock';
import { pathToUrl, resolveMarkdownHref, isReadableFilePath } from '../lib/paths';

const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    input: [...(defaultSchema.attributes?.input ?? []), 'type', 'checked', 'disabled'],
    span: [...(defaultSchema.attributes?.span ?? []), 'className', 'class'],
  },
};

interface MarkdownViewProps {
  content: string;
  filePath: string;
  hash?: string;
}

export function MarkdownView({ content, filePath, hash }: MarkdownViewProps) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [content, hash]);

  return (
    <article className="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
        components={{
          a({ href, children, ...props }) {
            const resolved = href ? resolveMarkdownHref(filePath, href) : null;
            if (resolved && (resolved.path.toLowerCase().endsWith('.md') || isReadableFilePath(resolved.path))) {
              const url = pathToUrl(resolved.path) + (resolved.hash ? `#${resolved.hash}` : '');
              return (
                <a
                  href={url}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(url);
                  }}
                  {...props}
                >
                  {children}
                </a>
              );
            }
            return (
              <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
                {children}
              </a>
            );
          },
          h1({ children, ...props }) {
            const id = slugFromChildren(children);
            return (
              <h1 id={id} {...props}>
                {children}
              </h1>
            );
          },
          h2({ children, ...props }) {
            const id = slugFromChildren(children);
            return (
              <h2 id={id} {...props}>
                {children}
              </h2>
            );
          },
          h3({ children, ...props }) {
            const id = slugFromChildren(children);
            return (
              <h3 id={id} {...props}>
                {children}
              </h3>
            );
          },
          h4({ children, ...props }) {
            const id = slugFromChildren(children);
            return (
              <h4 id={id} {...props}>
                {children}
              </h4>
            );
          },
          span({ className, children, ...props }) {
            if (className?.includes('status-badge')) {
              return (
                <span className={className} {...props}>
                  {children}
                </span>
              );
            }
            return (
              <span className={className} {...props}>
                {children}
              </span>
            );
          },
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className ?? '');
            const lang = match?.[1];
            const text = String(children).replace(/\n$/, '');
            if (lang === 'mermaid') {
              return <MermaidBlock code={text} />;
            }
            const isBlock = className?.includes('language-');
            if (isBlock) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }
            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
          pre({ children, ...props }) {
            const child = Array.isArray(children) ? children[0] : children;
            if (
              child &&
              typeof child === 'object' &&
              'props' in child &&
              (child.props as { className?: string }).className?.includes('language-mermaid')
            ) {
              return <>{children}</>;
            }
            return <pre {...props}>{children}</pre>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </article>
  );
}

function slugFromChildren(children: ReactNode): string {
  const text = flattenText(children);
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function flattenText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return flattenText((node as { props: { children?: ReactNode } }).props.children);
  }
  return '';
}