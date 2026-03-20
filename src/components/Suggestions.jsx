import React, { useState } from 'react';

const TYPE_CONFIG = {
  interjection: { label: 'INTERJECT', icon: '⚡', className: 'type-interjection' },
  response:     { label: 'RESPOND',   icon: '💬', className: 'type-response' },
  question:     { label: 'ASK',       icon: '❓', className: 'type-question' },
  strategic:    { label: 'STRATEGY',  icon: '🧠', className: 'type-strategic' },
};

function SuggestionCard({ suggestion, index }) {
  const [copied, setCopied] = useState(false);

  const type = typeof suggestion === 'string'
    ? 'response'
    : (suggestion.type || 'response');

  const text = typeof suggestion === 'string'
    ? suggestion
    : suggestion.text;

  const rationale = typeof suggestion === 'string'
    ? null
    : suggestion.rationale;

  const timing = typeof suggestion === 'string'
    ? null
    : suggestion.timing;

  const config = TYPE_CONFIG[type] || TYPE_CONFIG.response;
  const isStrategic = type === 'strategic';

  const handleCopy = () => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className={`suggestion-card ${config.className}`}
      onClick={handleCopy}
      title={isStrategic ? 'Strategic note (click to copy)' : 'Click to copy'}
    >
      <div className="suggestion-top-row">
        <span className={`type-badge ${config.className}`}>
          <span className="type-icon">{config.icon}</span>
          {config.label}
        </span>
        {timing && (
          <span className={`timing-badge ${timing === 'now' ? 'timing-urgent' : ''}`}>
            {timing}
          </span>
        )}
        <span className="copy-hint">{copied ? 'copied!' : 'copy'}</span>
      </div>

      <div className={`suggestion-body ${isStrategic ? 'strategic-body' : ''}`}>
        {text}
      </div>

      {rationale && (
        <div className="suggestion-rationale">
          {rationale}
        </div>
      )}
    </div>
  );
}

export default function Suggestions({ suggestions, isLoading, error, viewingExchange, onBackToLive }) {
  const isHistoryView = !!viewingExchange;

  return (
    <div className={`suggestions-panel ${isHistoryView ? 'history-view' : ''}`}>
      <div className="panel-header">
        {isHistoryView ? (
          <>
            <span className="panel-label">Advice for segment</span>
            <button className="back-to-live-btn" onClick={onBackToLive}>
              ← Back to live
            </button>
          </>
        ) : (
          <>
            <span className="panel-label">Live Advice</span>
            {isLoading && <span className="loading-badge">analyzing...</span>}
          </>
        )}
      </div>

      {isHistoryView && (
        <div className="history-context">
          <span className="history-context-label">What was said:</span>
          <p className="history-context-text">{viewingExchange.transcript}</p>
        </div>
      )}

      {error && !isHistoryView && (
        <div className="suggestion-error">{error}</div>
      )}

      <div className="suggestions-list">
        {suggestions.length === 0 && !isLoading && !error ? (
          <p className="suggestions-placeholder">
            Advice will appear here once conversation context is available
          </p>
        ) : (
          suggestions.map((suggestion, i) => (
            <SuggestionCard
              key={`${i}-${typeof suggestion === 'string' ? suggestion.slice(0, 20) : suggestion.text?.slice(0, 20)}`}
              suggestion={suggestion}
              index={i}
            />
          ))
        )}
      </div>
    </div>
  );
}
