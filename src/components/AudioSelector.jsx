import React from 'react';

export default function AudioSelector({ devices, selectedDevice, onSelect, disabled }) {
  return (
    <div className="audio-selector no-drag">
      <label className="selector-label">Audio Source</label>
      <select
        className="device-select"
        value={selectedDevice?.deviceId || ''}
        onChange={(e) => {
          const device = devices.find((d) => d.deviceId === e.target.value);
          if (device) onSelect(device);
        }}
        disabled={disabled}
      >
        <option value="" disabled>
          Select audio source...
        </option>
        {devices.map((device) => (
          <option key={device.deviceId} value={device.deviceId}>
            {device.label}
          </option>
        ))}
      </select>
    </div>
  );
}
