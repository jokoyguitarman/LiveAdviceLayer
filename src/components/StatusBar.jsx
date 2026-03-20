import React from 'react';

export default function StatusBar({ isRecording, transcriptCount, lastError }) {
  return (
    <div className="status-bar">
      <div className="status-left">
        <span className={`status-dot ${isRecording ? 'recording' : 'idle'}`} />
        <span className="status-text">
          {isRecording ? 'Recording' : 'Idle'}
        </span>
      </div>
      <div className="status-right">
        {lastError && (
          <span className="status-error" title={lastError}>
            ⚠
          </span>
        )}
        <span className="status-count">{transcriptCount} segments</span>
      </div>
    </div>
  );
}
