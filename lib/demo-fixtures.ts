import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TreeNode } from './github-client.ts';

export const DEMO_MARKDOWN_PATH = 'tailoredtech/documents/invoices/demo-invoice.md';
export const DEMO_PDF_PATH =
  'tailoredtech/documents/invoices/files/2026-11-23_INV-0140_reissued_SAR-19550.pdf';

export const DEMO_TREE: TreeNode[] = [
  {
    name: 'tailoredtech',
    path: 'tailoredtech',
    type: 'dir',
    children: [
      {
        name: 'documents',
        path: 'tailoredtech/documents',
        type: 'dir',
        children: [
          {
            name: 'invoices',
            path: 'tailoredtech/documents/invoices',
            type: 'dir',
            children: [
              {
                name: 'demo-invoice.md',
                path: DEMO_MARKDOWN_PATH,
                type: 'file',
                size: 420,
              },
              {
                name: 'files',
                path: 'tailoredtech/documents/invoices/files',
                type: 'dir',
                children: [
                  {
                    name: '2026-11-23_INV-0140_reissued_SAR-19550.pdf',
                    path: DEMO_PDF_PATH,
                    type: 'file',
                    size: 245_000,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

export const DEMO_MARKDOWN = `---
title: Demo invoice
---

# Invoice INV-0140

| Field | Value |
|-------|-------|
| Status | <span class="status-badge status-badge--yellow"><span class="status-badge__dot"></span>Pending</span> |
| Amount | SAR 19,550 |

Download the [original PDF](./files/2026-11-23_INV-0140_reissued_SAR-19550.pdf).

\`\`\`mermaid
flowchart LR
  A[Quote] --> B[Invoice]
  B --> C[Payment]
\`\`\`
`;

export function demoPdfBytes(): Buffer {
  return readFileSync(join(process.cwd(), 'public/fixtures/sample.pdf'));
}

export function isDemoMode(env: Record<string, string | undefined>): boolean {
  return !env.GITHUB_TOKEN;
}