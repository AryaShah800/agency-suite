import React from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from './ui';

/** Page header: the page title, an optional one-line description and the page's primary action. */
export default function Navbar({ title, description, onQuickAction, actionLabel = 'New', actions }) {
  const { user } = useAuth();
  const isClient = user?.role === 'CLIENT';

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/90 px-4 py-3 backdrop-blur-md md:px-8">
      <div className="flex min-h-10 items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate font-display text-lg font-semibold text-ink md:text-xl">{title}</h1>
          {description && <p className="hidden truncate text-xs text-ink-muted sm:block">{description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {onQuickAction && (
            <Button variant={isClient ? 'client' : 'primary'} size="sm" onClick={onQuickAction}>
              <Plus className="size-4" aria-hidden="true" />
              {actionLabel}
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
