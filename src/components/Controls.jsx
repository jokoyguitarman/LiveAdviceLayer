import React from 'react';

export default function Controls({
  isRecording,
  onToggleRecording,
  isPinned,
  onTogglePin,
  onExport,
  onOpenFolder,
}) {
  const handleMinimize = () => window.electronAPI?.minimizeWindow();
  const handleClose = () => window.electronAPI?.closeWindow();

  return (
    <div className="controls no-drag">
      <div className="control-group">
        <button
          className={`control-btn record-btn ${isRecording ? 'active' : ''}`}
          onClick={onToggleRecording}
          title={isRecording ? 'Stop listening' : 'Start listening'}
        >
          <span className={`record-dot ${isRecording ? 'pulse' : ''}`} />
          {isRecording ? 'Stop' : 'Start'}
        </button>

        <button
          className="control-btn icon-btn"
          onClick={onExport}
          title="Export session log"
        >
          💾
        </button>
        <button
          className="control-btn icon-btn"
          onClick={onOpenFolder}
          title="Open saved sessions folder"
        >
          📂
        </button>
      </div>

      <div className="control-group">
        <button
          className={`control-btn icon-btn ${isPinned ? 'active' : ''}`}
          onClick={onTogglePin}
          title={isPinned ? 'Unpin' : 'Pin on top'}
        >
          📌
        </button>
        <button className="control-btn icon-btn" onClick={handleMinimize} title="Minimize">
          —
        </button>
        <button className="control-btn icon-btn close-btn" onClick={handleClose} title="Hide">
          ✕
        </button>
      </div>
    </div>
  );
}
