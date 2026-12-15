import { useEffect, useId, useRef, type ReactNode } from 'react';

import styles from './ConfirmDialog.module.scss';

export interface ConfirmDialogProps {
  title: string;
  confirmLabel: string;
  pendingLabel: string;
  cancelLabel?: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children: ReactNode;
}

export const ConfirmDialog = ({
  title,
  confirmLabel,
  pendingLabel,
  cancelLabel = 'Cancel',
  pending,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) => {
  const titleId = useId();
  const bodyId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  // Focus moves in on open and back to whatever opened the dialog on close, so
  // a keyboard user lands where they left off rather than at the top of the page.
  useEffect(() => {
    const opener = document.activeElement;

    confirmRef.current?.focus();

    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  // A native listener, because jsx-a11y rightly refuses a JSX key handler on a
  // non-interactive element — yet a modal must own Escape and keep Tab inside.
  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!pending) onCancel();

        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = [...dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
      const first = focusable.at(0);
      const last = focusable.at(-1);

      if (first === undefined || last === undefined) {
        event.preventDefault();

        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    dialog.addEventListener('keydown', handleKeyDown);

    return () => {
      dialog.removeEventListener('keydown', handleKeyDown);
    };
  }, [pending, onCancel]);

  return (
    <div className={styles.backdrop}>
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
      >
        <h2 className={styles.heading} id={titleId}>
          {title}
        </h2>
        <div className={styles.body} id={bodyId}>
          {children}
        </div>
        <div className={styles.actions}>
          <button
            ref={confirmRef}
            className={styles.primary}
            type="button"
            onClick={onConfirm}
            disabled={pending}
          >
            {pending ? pendingLabel : confirmLabel}
          </button>
          <button className={styles.secondary} type="button" onClick={onCancel} disabled={pending}>
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
