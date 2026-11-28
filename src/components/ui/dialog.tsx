import React from 'react';
import { X } from 'lucide-react';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  /** Заголовок без отступа и описания — для окон со своей сеткой. */
  plainHeader?: boolean;
}

/**
 * Centered modal dialog. Sized for comfortable reading rather than squeezed into
 * a corner, and scrolls internally when the content is taller than the window.
 */
export const Dialog: React.FC<DialogProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className = '',
  plainHeader = false,
}) => {
  const dialogRef = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();

    // Селектор потенциально фокусируемых элементов внутри окна.
    const FOCUSABLE_SELECTOR =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

    // Список видимых фокусируемых элементов: скрытые (display: none,
    // visibility: hidden или нулевой размер) при обходе пропускаем.
    const getFocusable = (): HTMLElement[] =>
      Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((element) => {
        const style = window.getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });

    // Нативный showModal() не замыкает Tab внутри окна: после последнего
    // элемента фокус уходит на <body>. Удерживаем фокус вручную.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      // Фокус вне окна (например, на <body>) — возвращаем на первый элемент.
      if (!active || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }

      // С последнего элемента по Tab — на первый.
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
        return;
      }

      // С первого элемента по Shift+Tab — на последний.
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      }
    };

    // Слушатель живёт только пока окно открыто.
    if (!open) return;
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      className={`app-dialog ${plainHeader ? 'is-plain-header' : ''} ${className}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-heading">
        <div className="dialog-heading-text">
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Закрыть">
          <X size={16} />
        </button>
      </div>
      <div className="dialog-content">{children}</div>
      {footer && <div className="dialog-footer">{footer}</div>}
    </dialog>
  );
};
