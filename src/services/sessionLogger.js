const TYPE_LABELS = {
  interjection: 'INTERJECT',
  response: 'RESPOND',
  question: 'ASK',
  strategic: 'STRATEGY',
};

const TYPE_ICONS = {
  interjection: '⚡',
  response: '💬',
  question: '❓',
  strategic: '🧠',
};

export class SessionLogger {
  constructor() {
    this.sessionStart = null;
    this.meetingContext = '';
    this.exchanges = [];
    this.autoSaveFilename = null;
  }

  startSession(meetingContext) {
    this.sessionStart = new Date();
    this.meetingContext = meetingContext || '';
    this.exchanges = [];

    const ts = this.sessionStart.toISOString().replace(/[:.]/g, '-').slice(0, 19);
    this.autoSaveFilename = `session-${ts}.md`;
  }

  logExchange(transcriptSegment, suggestions) {
    this.exchanges.push({
      timestamp: new Date(),
      transcript: transcriptSegment,
      suggestions: suggestions || [],
    });

    this._autoSave();
  }

  _formatDocument() {
    if (!this.sessionStart) return '';

    const dateStr = this.sessionStart.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const timeStr = this.sessionStart.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    let doc = `# Meeting Session — ${dateStr}, ${timeStr}\n\n`;

    if (this.meetingContext) {
      doc += `**Context:** ${this.meetingContext}\n\n`;
    }

    doc += `---\n\n`;

    for (const exchange of this.exchanges) {
      const time = exchange.timestamp.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      doc += `## [${time}] What was said\n\n`;
      doc += `> ${exchange.transcript.replace(/\n/g, '\n> ')}\n\n`;

      if (exchange.suggestions.length > 0) {
        doc += `### Advice\n\n`;

        for (const s of exchange.suggestions) {
          const type = typeof s === 'string' ? 'response' : (s.type || 'response');
          const text = typeof s === 'string' ? s : s.text;
          const rationale = typeof s === 'string' ? '' : (s.rationale || '');
          const timing = typeof s === 'string' ? '' : (s.timing || '');

          const icon = TYPE_ICONS[type] || '💬';
          const label = TYPE_LABELS[type] || 'RESPOND';
          const timingStr = timing ? ` _(${timing})_` : '';

          doc += `**${icon} ${label}**${timingStr}: "${text}"\n`;

          if (rationale) {
            doc += `> _${rationale}_\n`;
          }

          doc += `\n`;
        }
      }

      doc += `---\n\n`;
    }

    const endTime = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
    doc += `_Session logged from ${timeStr} to ${endTime} | ${this.exchanges.length} exchanges recorded_\n`;

    return doc;
  }

  async _autoSave() {
    if (!window.electronAPI || !this.autoSaveFilename) return;

    try {
      const content = this._formatDocument();
      await window.electronAPI.saveSessionLog(this.autoSaveFilename, content);
    } catch (err) {
      console.warn('Auto-save failed:', err);
    }
  }

  async exportSession() {
    if (!window.electronAPI) return { success: false, error: 'Not in Electron' };

    const content = this._formatDocument();
    return window.electronAPI.exportSession(content);
  }

  async openSessionsFolder() {
    if (!window.electronAPI) return;
    window.electronAPI.openSessionsFolder();
  }

  getExchangeCount() {
    return this.exchanges.length;
  }

  endSession() {
    this._autoSave();
    const count = this.exchanges.length;
    this.sessionStart = null;
    this.autoSaveFilename = null;
    return count;
  }
}

export const sessionLogger = new SessionLogger();
