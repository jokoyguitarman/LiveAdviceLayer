import React, { useState, useEffect, useCallback, useRef } from 'react';
import Overlay from './components/Overlay';
import Controls from './components/Controls';
import AudioSelector from './components/AudioSelector';
import Transcript from './components/Transcript';
import Suggestions from './components/Suggestions';
import StatusBar from './components/StatusBar';
import { audioCaptureService } from './services/audioCapture';
import { transcriptionService } from './services/transcription';
import { advisorService } from './services/advisor';
import { sessionLogger } from './services/sessionLogger';

export default function App() {
  const [devices, setDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isPinned, setIsPinned] = useState(true);
  const [transcriptEntries, setTranscriptEntries] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [isAdvisorLoading, setIsAdvisorLoading] = useState(false);
  const [lastError, setLastError] = useState(null);
  const [meetingContext, setMeetingContext] = useState('');
  const [showContext, setShowContext] = useState(false);
  const [exchangeHistory, setExchangeHistory] = useState([]);
  const [viewingExchangeId, setViewingExchangeId] = useState(null);

  const pendingChunks = useRef([]);
  const processingRef = useRef(false);
  const exchangeIdCounter = useRef(0);

  useEffect(() => {
    loadDevices();

    navigator.mediaDevices?.addEventListener('devicechange', loadDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener('devicechange', loadDevices);
      audioCaptureService.stop();
    };
  }, []);

  async function loadDevices() {
    try {
      // Trigger permission prompt so labels are populated
      try {
        const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        tempStream.getTracks().forEach((t) => t.stop());
      } catch {}

      const available = await audioCaptureService.getAvailableDevices();
      setDevices(available);
      if (available.length > 0 && !selectedDevice) {
        setSelectedDevice(available[0]);
      }
    } catch (err) {
      console.error('Failed to load devices:', err);
    }
  }

  const processQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;

    while (pendingChunks.current.length > 0) {
      const chunk = pendingChunks.current.shift();

      try {
        const result = await transcriptionService.transcribe(chunk);

        if (result.error) {
          setLastError(result.error);
        } else {
          setLastError(null);
        }

        setTranscriptEntries([...transcriptionService.getEntries()]);

        // Trigger advisor after transcription
        const rollingTranscript = transcriptionService.getRollingTranscript();
        if (rollingTranscript.length > 20) {
          setIsAdvisorLoading(true);
          const adviceResult = await advisorService.getSuggestions(rollingTranscript);
          if (adviceResult.suggestions && adviceResult.suggestions.length > 0) {
            const exchId = ++exchangeIdCounter.current;

            setSuggestions(adviceResult.suggestions);
            sessionLogger.logExchange(rollingTranscript, adviceResult.suggestions);

            // Tag the latest transcript entry with this exchange ID
            const entries = transcriptionService.getEntries();
            if (entries.length > 0) {
              entries[entries.length - 1].exchangeId = exchId;
              setTranscriptEntries([...entries]);
            }

            // Store exchange in history
            setExchangeHistory((prev) => [
              ...prev,
              {
                id: exchId,
                transcript: rollingTranscript,
                suggestions: adviceResult.suggestions,
                timestamp: Date.now(),
              },
            ]);
          }
          if (adviceResult.error) {
            setLastError(adviceResult.error);
          }
          setIsAdvisorLoading(false);
        }
      } catch (err) {
        console.error('Processing error:', err);
        setLastError(err.message);
      }
    }

    processingRef.current = false;
  }, []);

  const handleChunkReady = useCallback(
    (audioData) => {
      pendingChunks.current.push(audioData);
      processQueue();
    },
    [processQueue]
  );

  const toggleRecording = useCallback(async () => {
    if (isRecording) {
      audioCaptureService.stop();
      const exchangeCount = sessionLogger.endSession();
      setIsRecording(false);
      if (exchangeCount > 0) {
        setLastError(null);
      }
    } else {
      if (!selectedDevice) {
        setLastError('Please select an audio source first');
        return;
      }

      try {
        advisorService.setMeetingContext(meetingContext);
        sessionLogger.startSession(meetingContext);
        await audioCaptureService.startCapture(selectedDevice, handleChunkReady);
        setIsRecording(true);
        setLastError(null);
      } catch (err) {
        setLastError(`Failed to start capture: ${err.message}`);
      }
    }
  }, [isRecording, selectedDevice, meetingContext, handleChunkReady]);

  const handleExport = useCallback(async () => {
    const result = await sessionLogger.exportSession();
    if (result?.error) setLastError(result.error);
  }, []);

  const handleOpenFolder = useCallback(() => {
    sessionLogger.openSessionsFolder();
  }, []);

  const handleTranscriptClick = useCallback((exchangeId) => {
    if (viewingExchangeId === exchangeId) {
      setViewingExchangeId(null);
    } else {
      setViewingExchangeId(exchangeId);
    }
  }, [viewingExchangeId]);

  const viewedExchange = viewingExchangeId
    ? exchangeHistory.find((e) => e.id === viewingExchangeId)
    : null;

  const togglePin = useCallback(() => {
    const newPinned = !isPinned;
    setIsPinned(newPinned);
    window.electronAPI?.togglePin(newPinned);
  }, [isPinned]);

  return (
    <Overlay>
      <Controls
        isRecording={isRecording}
        onToggleRecording={toggleRecording}
        isPinned={isPinned}
        onTogglePin={togglePin}
        onExport={handleExport}
        onOpenFolder={handleOpenFolder}
      />

      <AudioSelector
        devices={devices}
        selectedDevice={selectedDevice}
        onSelect={setSelectedDevice}
        disabled={isRecording}
      />

      <div className="context-input-section no-drag">
        <button
          className="control-btn"
          onClick={() => setShowContext(!showContext)}
          style={{ width: '100%', justifyContent: 'center', fontSize: '11px' }}
        >
          {showContext ? 'Hide Context' : 'Set Meeting Context (optional)'}
        </button>
        {showContext && (
          <textarea
            className="context-input"
            rows={2}
            placeholder="E.g. 'Sales call with client about Q2 targets' or 'Sprint planning meeting'"
            value={meetingContext}
            onChange={(e) => setMeetingContext(e.target.value)}
            disabled={isRecording}
          />
        )}
      </div>

      <Transcript
        entries={transcriptEntries}
        isRecording={isRecording}
        onEntryClick={handleTranscriptClick}
        activeExchangeId={viewingExchangeId}
      />

      <Suggestions
        suggestions={viewedExchange ? viewedExchange.suggestions : suggestions}
        isLoading={isAdvisorLoading}
        error={lastError}
        viewingExchange={viewedExchange}
        onBackToLive={() => setViewingExchangeId(null)}
      />

      <StatusBar
        isRecording={isRecording}
        transcriptCount={transcriptEntries.length}
        lastError={lastError}
      />
    </Overlay>
  );
}
