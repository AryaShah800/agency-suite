import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { X, CheckCircle2, AlertCircle } from 'lucide-react';

/* ------------------------------------------------------------------ Button */

const BUTTON_VARIANTS = {
  primary: 'bg-brass text-white hover:bg-brass-dark shadow-card',
  client: 'bg-forest text-white hover:bg-forest/90 shadow-card',
  secondary: 'bg-surface text-ink border border-border hover:border-ink/25 hover:bg-paper',
  ghost: 'text-ink-muted hover:text-ink hover:bg-ink/5',
  danger: 'bg-rust text-white hover:bg-rust/90',
  'danger-ghost': 'text-rust hover:bg-rust-soft',
};
const BUTTON_SIZES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
};

/** One button style for the whole app: rounded-md, 150ms colour transition, scale on press. */
export function Button({ variant = 'primary', size = 'md', className = '', type = 'button', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center rounded-md font-semibold whitespace-nowrap transition-[background-color,border-color,color,scale] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...props}
    />
  );
}

/* ------------------------------------------------------------------ Card */

export function Card({ as: Tag = 'section', className = '', children, ...props }) {
  return (
    <Tag className={`rounded-lg border border-border bg-surface shadow-card ${className}`} {...props}>
      {children}
    </Tag>
  );
}

export function CardHeader({ title, action, icon: Icon }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
      <h3 className="flex min-w-0 items-center gap-2 font-display text-base font-semibold text-ink">
        {Icon && <Icon className="size-4 shrink-0 text-brass" strokeWidth={1.75} aria-hidden="true" />}
        <span className="truncate">{title}</span>
      </h3>
      {action && <div className="shrink-0 text-xs text-ink-muted">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ Form field */

const CONTROL = 'w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-faint transition-[border-color,box-shadow] duration-150 hover:border-ink/25 focus:border-brass focus:outline-hidden focus:ring-3 focus:ring-brass/15';

/** Label + control with a real htmlFor/id link, optional hint and error text. */
export function Field({ label, hint, error, required, children, className = '' }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const control = React.Children.only(children);
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-ink-muted">
        {label}{required && <span className="text-rust" aria-hidden="true"> *</span>}
      </label>
      {React.cloneElement(control, {
        id,
        required,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined,
        className: `${CONTROL} ${control.props.className || ''}`,
      })}
      {hint && <p id={hintId} className="mt-1 text-xs text-ink-muted">{hint}</p>}
      {error && <p id={errorId} className="mt-1 text-xs text-rust">{error}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ Modal */

/**
 * Native <dialog> modal: the browser traps focus, makes the page inert, closes on Escape
 * and returns focus to the opener, so none of that is reimplemented here.
 */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  const width = size === 'lg' ? 'max-w-2xl' : size === 'sm' ? 'max-w-sm' : 'max-w-md';
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`m-auto w-[calc(100%-2rem)] ${width} rounded-xl border border-border bg-surface p-0 text-ink shadow-lift backdrop:bg-ink/40 backdrop:backdrop-blur-[2px] open:animate-[dialog-in_180ms_cubic-bezier(0.2,0,0,1)]`}
    >
      {open && (
        <div className="flex max-h-[calc(100dvh-4rem)] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
            <div>
              <h2 id={titleId} className="font-display text-lg font-semibold text-ink">{title}</h2>
              {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 rounded-md p-2 text-ink-muted hover:bg-ink/5 hover:text-ink">
              <X className="size-4" />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-border bg-paper/60 px-6 py-3.5">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

/* ------------------------------------------------------------------ Toasts + confirm */

const FeedbackContext = createContext(null);

/** App-wide toasts and an async confirm() that replace window.alert / window.confirm. */
export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);

  const toast = useCallback((message, tone = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((list) => [...list, { id, message, tone }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4500);
  }, []);

  const confirm = useCallback((options) => new Promise((resolve) => {
    setConfirmState({ ...options, resolve });
  }), []);

  const settle = (value) => {
    confirmState?.resolve(value);
    setConfirmState(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);
  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6">
        {toasts.map((t) => (
          <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'} className="pointer-events-auto flex max-w-sm items-start gap-2.5 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-ink shadow-lift animate-[toast-in_200ms_cubic-bezier(0.2,0,0,1)]">
            {t.tone === 'error'
              ? <AlertCircle className="mt-0.5 size-4 shrink-0 text-rust" aria-hidden="true" />
              : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-forest" aria-hidden="true" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
      <Modal
        open={Boolean(confirmState)}
        onClose={() => settle(false)}
        size="sm"
        title={confirmState?.title || 'Are you sure?'}
        footer={(
          <>
            <Button variant="secondary" size="sm" onClick={() => settle(false)}>Cancel</Button>
            <Button variant={confirmState?.danger ? 'danger' : 'primary'} size="sm" onClick={() => settle(true)}>
              {confirmState?.confirmLabel || 'Confirm'}
            </Button>
          </>
        )}
      >
        <p className="text-sm text-ink-muted">{confirmState?.message}</p>
      </Modal>
    </FeedbackContext.Provider>
  );
}

const FALLBACK_FEEDBACK = {
  toast: (message) => console.info(message),
  confirm: async ({ message }) => window.confirm(message),
};

export function useFeedback() {
  return useContext(FeedbackContext) ?? FALLBACK_FEEDBACK;
}

/* ------------------------------------------------------------------ Misc */

export function StatusPill({ tone = 'neutral', children }) {
  const tones = {
    forest: 'bg-forest-soft text-forest',
    brass: 'bg-brass-soft text-brass-dark',
    rust: 'bg-rust-soft text-rust',
    neutral: 'bg-paper text-ink-muted ring-1 ring-inset ring-border',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {Icon && <div className="mb-3 rounded-full bg-paper p-3 ring-1 ring-border"><Icon className="size-5 text-ink-muted" aria-hidden="true" /></div>}
      <p className="font-display text-base font-semibold text-ink">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-ink-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** "Showing 20 of 54 · Load more" footer for paged lists. */
export function LoadMore({ shown, total, hasNext, loading, onClick, noun = 'items' }) {
  if (total === 0) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-ink-muted">
      <span className="tabular">Showing {shown} of {total} {noun}</span>
      {hasNext && (
        <Button variant="secondary" size="sm" onClick={onClick} disabled={loading}>
          {loading ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </div>
  );
}

export const inr = (value) => `₹${Math.round(Number(value) || 0).toLocaleString('en-IN')}`;
