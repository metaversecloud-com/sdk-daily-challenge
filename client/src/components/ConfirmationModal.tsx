import { KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { NoImage } from "../../../../../topia-prototypes/topia-frontend/packages/topia-blocks/src/components/3_molecules/ChannelRow/ChannelRow.stories";

export const ConfirmationModal = ({
  title,
  message,
  handleOnConfirm,
  handleToggleShowConfirmationModal,
}: {
  title: string;
  message: string;
  handleOnConfirm: () => void;
  handleToggleShowConfirmationModal: () => void;
}) => {
  const [areButtonsDisabled, setAreButtonsDisabled] = useState(false);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const messageId = useId();

  // Focus the safe choice on open, and return focus to whatever opened the modal on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelButtonRef.current?.focus();
    return () => previouslyFocused?.focus();
  }, []);

  const onConfirm = () => {
    setAreButtonsDisabled(true);
    handleOnConfirm();
    handleToggleShowConfirmationModal();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && !areButtonsDisabled) {
      event.stopPropagation();
      handleToggleShowConfirmationModal();
    } else if (event.key === "Tab") {
      // Trap focus between the two buttons.
      event.preventDefault();
      const next = document.activeElement === cancelButtonRef.current ? confirmButtonRef : cancelButtonRef;
      next.current?.focus();
    }
  };

  return (
    <div
      className="modal-container"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onKeyDown={handleKeyDown}
    >
      <div className="modal">
        <h4 className="h4" id={titleId}>
          {title}
        </h4>
        <p className="p2" id={messageId}>
          {message}
        </p>
        <div className="actions">
          <button
            ref={cancelButtonRef}
            id="close"
            type="button"
            className="btn dc-btn dc-btn--outline"
            onClick={handleToggleShowConfirmationModal}
            disabled={areButtonsDisabled}
          >
            No
          </button>
          <button
            ref={confirmButtonRef}
            type="button"
            className="btn dc-btn dc-btn-danger"
            onClick={onConfirm}
            disabled={areButtonsDisabled}
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
