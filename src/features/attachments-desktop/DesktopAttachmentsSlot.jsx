import { useState } from 'react';
import { getDesktopBridge } from '../../platform/capabilities';

// eslint-disable-next-line react/prop-types
export default function DesktopAttachmentsSlot({ onAttachmentsSelected }) {
  const [isSelecting, setIsSelecting] = useState(false);
  const [error, setError] = useState('');
  const bridge = getDesktopBridge();

  if (!bridge) return null;

  const selectFiles = async () => {
    setError('');
    setIsSelecting(true);
    try {
      const attachments = await bridge.attachments.selectFiles();
      if (attachments.length) await onAttachmentsSelected(attachments);
    } catch (selectionError) {
      setError(selectionError instanceof Error ? selectionError.message : String(selectionError));
    } finally {
      setIsSelecting(false);
    }
  };

  return (
    <div className="task-details-desktop-attachments">
      <button
        type="button"
        onClick={selectFiles}
        disabled={isSelecting}
        className="task-details-attachment-upload"
      >
        {isSelecting ? 'Adding desktop files...' : 'Choose desktop files'}
      </button>
      {error && <p className="task-details-attachment-error" role="alert">{error}</p>}
    </div>
  );
}
