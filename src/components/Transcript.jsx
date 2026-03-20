import React, { useEffect, useRef } from 'react';

export default function Transcript({ entries, isRecording, onEntryClick, activeExchangeId }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries]);

  return (
    <div className="transcript-panel">
      <div className="panel-header">
        <span className="panel-label">Transcript</span>
        {isRecording && <span className="live-badge">LIVE</span>}
      </div>
      <div className="transcript-scroll" ref={scrollRef}>
        {entries.length === 0 ? (
          <p className="transcript-placeholder">
            {isRecording
              ? 'Listening for speech...'
              : 'Press Start to begin listening'}
          </p>
        ) : (
          entries.map((entry, i) => {
            const hasAdvice = !!entry.exchangeId;
            const isActive = entry.exchangeId === activeExchangeId;

            return (
              <div
                key={i}
                className={
                  'transcript-entry' +
                  (hasAdvice ? ' has-advice' : '') +
                  (isActive ? ' active-entry' : '')
                }
                onClick={hasAdvice ? () => onEntryClick(entry.exchangeId) : undefined}
                title={hasAdvice ? 'Click to view advice for this segment' : undefined}
              >
                <span className="entry-time">
                  {new Date(entry.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
                <span className="entry-text">{entry.text}</span>
                {hasAdvice && <span className="entry-link-icon">→</span>}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
