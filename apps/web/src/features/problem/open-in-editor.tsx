'use client';
import { ChevronDownIcon, CodeXmlIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu';
import { ZedDialog } from '@/features/editors/zed';
import { EXTENSION, MARKETPLACE, OPEN_VSX } from '@/lib/links';

const OTHERS = [
  { label: 'VS Code Insiders', scheme: 'vscode-insiders' },
  { label: 'Antigravity IDE', scheme: 'antigravity-ide' },
  { label: 'Cursor', scheme: 'cursor' },
];

const link = (scheme: string, slug: string) => `${scheme}://${EXTENSION}/problem/${slug}`;

const INSTALL = 'text-accent-text underline-offset-2 hover:underline';

/** A page cannot tell whether the extension is installed, so the links to get it are always shown. */
export function OpenInEditor({ slug }: { slug: string }) {
  const [zed, setZed] = useState(false);
  return (
    <Card className="hidden space-y-2 p-4 md:block" data-testid="open-in-editor">
      <div className="flex gap-2">
        <Button asChild size="lg" className="min-w-0 flex-1">
          <a href={link('vscode', slug)}>
            <CodeXmlIcon /> Open in VS Code
          </a>
        </Button>
        <Menu>
          <MenuTrigger asChild>
            <Button size="lg" className="px-3" aria-label="Open in another editor">
              <ChevronDownIcon />
            </Button>
          </MenuTrigger>
          <MenuContent align="end">
            {OTHERS.map((e) => (
              <MenuItem key={e.scheme} asChild>
                <a href={link(e.scheme, slug)}>{e.label}</a>
              </MenuItem>
            ))}
            <MenuItem onSelect={() => setZed(true)}>Zed</MenuItem>
          </MenuContent>
        </Menu>
        <ZedDialog open={zed} onOpenChange={setZed} slug={slug} />
      </div>
      <p className="text-center text-xs text-fg-muted">
        Needs the interview++ extension, for{' '}
        <a href={MARKETPLACE} target="_blank" rel="noreferrer" className={INSTALL}>
          VS Code
        </a>{' '}
        or{' '}
        <a href={OPEN_VSX} target="_blank" rel="noreferrer" className={INSTALL}>
          other editors
        </a>
        .
      </p>
    </Card>
  );
}
