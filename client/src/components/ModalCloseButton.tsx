import { forwardRef } from "react";

interface ModalCloseButtonProps {
  onClick: () => void;
  /** Accessible name; defaults to "Close". */
  label?: string;
}

/** The X in the top right corner of a modal. The modal needs `position: relative` (see `.dc-modal-closable`). */
export const ModalCloseButton = forwardRef<HTMLButtonElement, ModalCloseButtonProps>(
  ({ onClick, label = "Close" }, ref) => (
    <button ref={ref} type="button" className="dc-modal-close" aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
        <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </button>
  ),
);

ModalCloseButton.displayName = "ModalCloseButton";

export default ModalCloseButton;
