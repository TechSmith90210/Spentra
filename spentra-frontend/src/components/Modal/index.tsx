/**
 * @file Modal/index.tsx
 * @description Spentra design system Modal component.
 *
 * A centered dialog with backdrop blur, body scroll lock, and
 * click-outside-to-close behavior. Follows the editorial surface
 * hierarchy with surface-container-lowest panels and 1.5rem corners.
 *
 * @example
 * ```tsx
 * <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Expense">
 *   <form>...</form>
 * </Modal>
 * ```
 */

'use client';

import { useEffect, useCallback, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Size preset for the modal panel */
type ModalSize = 'sm' | 'md' | 'lg';

/** Props for the Modal component */
export interface ModalProps {
  /** Whether the modal is visible */
  isOpen: boolean;
  /** Callback fired when the modal should close */
  onClose: () => void;
  /** Modal header title */
  title?: string;
  /** Modal body content */
  children: ReactNode;
  /** Width preset for the modal panel */
  size?: ModalSize;
}

/** Max-width classes for each size preset */
const sizeStyles: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

/**
 * Modal — a centered overlay dialog for the Spentra UI.
 *
 * Features a blurred backdrop, CSS scale/opacity transitions,
 * body scroll locking, click-outside dismiss, and Escape key support.
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  /** Lock body scroll when the modal is open */
  useEffect(() => {
    if (isOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';

      return () => {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        document.body.style.overflow = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [isOpen]);

  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  /** Close on Escape key */
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    },
    []
  );

  useEffect(() => {
    if (isOpen) {
      const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const panel = panelRef.current;
      const targets = () => Array.from(panel?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]') ?? [])
        .filter(element => element.getClientRects().length);
      (targets()[0] ?? panel)?.focus();
      function onKey(event: KeyboardEvent) {
        handleKeyDown(event);
        if (event.key !== 'Tab') return;
        const elements = targets();
        const first = elements[0];
        const last = elements.at(-1);
        if (!first || !last) { event.preventDefault(); return; }
        if (!panel?.contains(document.activeElement) || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
      document.addEventListener('keydown', onKey);
      return () => {
        document.removeEventListener('keydown', onKey);
        previous?.focus();
      };
    }
  }, [isOpen, mounted, handleKeyDown]);

  /** Close when clicking the backdrop (outside panel) */
  const handleBackdropClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    },
    [onClose]
  );

  if (!isOpen || !mounted) return null;

  const modalContent = (
    <div
      className={[
        'fixed inset-0 z-[100]',
        'flex items-end sm:items-center justify-center',
        'bg-black/50 backdrop-blur-sm',
        'p-0 sm:p-4',
        // Entrance animation
        'animate-in fade-in duration-200',
      ].join(' ')}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Panel */}
      <div
        ref={panelRef}
        tabIndex={-1}
        className={[
          'w-full',
          sizeStyles[size],
          'max-h-[90dvh] sm:max-h-[85dvh]',
          'flex flex-col',
          'bg-surface-container-lowest',
          'rounded-t-[2.5rem] sm:rounded-[1.5rem] shadow-2xl',
          'p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6',
          // Animations
          'motion-safe:animate-slide-up motion-safe:sm:animate-scale-in',
        ].join(' ')}
      >
        {/* Mobile Drag Handle Pill */}
        <div className="w-12 h-1 bg-outline-variant/30 rounded-full mx-auto mb-3 shrink-0 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between mb-4 sm:mb-6 shrink-0">
          {title && (
            <h2 className="text-base sm:text-xl font-bold tracking-tight text-on-surface truncate pr-2">
              {title}
            </h2>
          )}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface-container-high transition-colors text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
            aria-label="Close modal"
            type="button"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto min-h-0 flex-1 pr-1 -mr-1">
          {children}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
