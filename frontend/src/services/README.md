# Audio Services Documentation

This directory contains audio services for voice recording, playback, and voice activity detection (VAD) for the Agent Claim Intake SPA.

## Overview

The audio services provide a complete solution for real-time voice interaction:

- **AudioRecorder**: Captures and processes microphone audio, sending it via WebSocket
- **AudioPlayer**: Receives and plays audio from the server via WebSocket
- **VoiceActivityDetector**: Detects when the user is speaking for interruption handling

## Features

### AudioRecorder
- Records audio from the microphone using Web Audio API and AudioWorklet
- Downmixes stereo to mono
- Resamples audio from 48kHz to 16kHz for voice quality
- Processes audio in 20ms chunks (320 bytes at 16kHz, mono, 16-bit PCM)
- Sends audio chunks via WebSocket as binary data
- Includes noise suppression, echo cancellation, and automatic gain control
- Uses modern AudioWorklet API for efficient audio processing

### AudioPlayer
- Receives audio data via WebSocket
- Buffers audio for smooth playback
- Supports interruption handling (stops playback when user speaks)
- Uses Web Audio API for high-quality playback

### VoiceActivityDetector
- Energy-based speech detection
- Configurable sensitivity and timing thresholds
- Callbacks for speech start/stop events
- Suitable for interruption handling

## Usage

### Basic Setup

```typescript
import { AudioRecorder, AudioPlayer, VoiceActivityDetector } from './services';

// Initialize services
const recorder = new AudioRecorder({
  targetSampleRate: 16000,
  chunkDurationMs: 20,
  websocketUrl: 'ws://localhost:8000/ws',
});

const player = new AudioPlayer({
  sampleRate: 16000,
  websocketUrl: 'ws://localhost:8000/ws',
  bufferSeconds: 0.5,
});

const vad = new VoiceActivityDetector({
  energyThreshold: 0.01,
  speechFrames: 3,
  silenceFrames: 10,
  sampleRate: 16000,
  fftSize: 2048,
});
```

### Recording Audio

```typescript
// Start recording
await recorder.startRecording();

// Check recording state
if (recorder.getIsRecording()) {
  console.log('Recording in progress');
}

// Stop recording
await recorder.stopRecording();
```

### Playing Audio

```typescript
// Start player (connects to WebSocket)
await player.start();

// Register callback for playback state changes
player.onPlaybackStateChange((isPlaying) => {
  console.log('Playback state:', isPlaying);
});

// Stop playback immediately (for interruptions)
player.stopPlayback();

// Stop player and close connection
await player.stop();
```

### Voice Activity Detection

```typescript
// Start VAD
await vad.start();

// Register callback for speech detection
vad.onSpeechDetected((isSpeaking) => {
  if (isSpeaking) {
    console.log('User started speaking');
    // Stop assistant audio playback
    player.stopPlayback();
  } else {
    console.log('User stopped speaking');
  }
});

// Check VAD state
if (vad.getIsSpeaking()) {
  console.log('User is currently speaking');
}

// Stop VAD
await vad.stop();
```

### Integrated Example (from App.tsx)

```typescript
useEffect(() => {
  const websocketUrl = 'ws://localhost:8000/ws';
  
  // Initialize all services
  const recorder = new AudioRecorder({ websocketUrl });
  const player = new AudioPlayer({ websocketUrl });
  const vad = new VoiceActivityDetector();

  // Set up VAD callback for interruption handling
  vad.onSpeechDetected((isSpeaking) => {
    if (isSpeaking) {
      player.stopPlayback(); // Stop assistant when user speaks
    }
  });

  // Cleanup on unmount
  return () => {
    recorder.stopRecording().catch(console.error);
    player.stop().catch(console.error);
    vad.stop().catch(console.error);
  };
}, []);
```

## Configuration Options

### AudioRecorder Configuration

```typescript
interface AudioRecorderConfig {
  targetSampleRate: number;    // Default: 16000
  chunkDurationMs: number;      // Default: 20
  websocketUrl: string;         // Default: 'ws://localhost:8000/ws'
}
```

### AudioPlayer Configuration

```typescript
interface AudioPlayerConfig {
  sampleRate: number;           // Default: 16000
  websocketUrl: string;         // Default: 'ws://localhost:8000/ws'
  bufferSeconds: number;        // Default: 0.5
}
```

### VoiceActivityDetector Configuration

```typescript
interface VoiceActivityDetectorConfig {
  energyThreshold: number;      // Default: 0.01 (higher = less sensitive)
  speechFrames: number;         // Default: 3 (frames to trigger speech)
  silenceFrames: number;        // Default: 10 (frames to trigger silence)
  sampleRate: number;           // Default: 16000
  fftSize: number;              // Default: 2048 (must be power of 2)
}
```

## Audio Format

The audio services use the following format for transmission:

- **Sample Rate**: 16kHz (16,000 Hz)
- **Channels**: Mono (1 channel)
- **Sample Format**: 16-bit signed integer PCM
- **Chunk Size**: 20ms (320 samples = 640 bytes)

This format is optimized for voice quality and efficient transmission over WebSocket.

## WebSocket Communication

### Outgoing (Client to Server)
- Audio chunks are sent as binary data (Int16Array)
- Each chunk represents 20ms of audio
- Chunks are sent continuously while recording

### Incoming (Server to Client)
- Audio data received as binary ArrayBuffer
- Converted to Int16Array for playback
- Queued and played sequentially

## Browser Compatibility

The audio services use modern Web APIs that require:

- **MediaDevices API**: For microphone access
- **Web Audio API**: For audio processing and playback
- **AudioWorklet API**: For efficient audio processing (Chrome 66+, Firefox 76+, Safari 14.1+, Edge 79+)
- **WebSocket API**: For real-time communication

**AudioWorklet Support:**
- Chrome/Edge: Version 66+ (March 2018)
- Firefox: Version 76+ (May 2020)
- Safari: Version 14.1+ (April 2021)

All modern browsers support AudioWorklet. Older browsers using the deprecated ScriptProcessorNode are no longer supported.

### Microphone Permissions

The browser will prompt for microphone access when starting recording or VAD. Users must grant permission for the services to function.

## Testing

Basic tests are provided in the `__tests__` directory. To run tests:

1. Build the application: `npm run build`
2. Open the application in a browser
3. Open browser console
4. Execute: `runAllTests()`

Tests verify:
- Service initialization
- Configuration handling
- State management
- Callback registration
- AudioWorklet support

## Logging

All services log to the browser console using a standard format:

```
{timestamp} {level} {ClassName} {message}
```

Log levels:
- **DEBUG**: Detailed information for debugging
- **INFO**: General information about service operations
- **WARN**: Warning messages for non-critical issues
- **ERROR**: Error messages for failures

Example:
```
2024-01-15T10:30:45.123Z INFO AudioRecorder Starting audio recording
2024-01-15T10:30:45.456Z DEBUG AudioRecorder Sent audio chunk: 640 bytes
```

## Best Practices

1. **Always clean up resources**: Call `stopRecording()`, `stop()`, etc. when done
2. **Handle errors**: Wrap async calls in try-catch blocks
3. **Check permissions**: Microphone access may be denied by the user
4. **Monitor connection**: WebSocket may disconnect; implement reconnection logic
5. **Adjust VAD sensitivity**: Tune `energyThreshold` based on environment noise
6. **Use interruption handling**: VAD + player integration prevents talking over users

## Production Deployment

### Building for Production

The AudioWorklet implementation requires special consideration for production builds:

1. **Build the frontend:**
   ```bash
   cd frontend
   npm run build
   ```

2. **Verify worklet file is in output:**
   ```bash
   ls ../static/audio-processor.worklet.js
   ```
   The worklet file should be present in the static directory.

3. **Backend configuration:**
   The FastAPI backend must serve the worklet file at `/audio-processor.worklet.js`. The backend includes a dedicated route handler for this file:
   
   ```python
   @app.get("/audio-processor.worklet.js")
   async def serve_worklet():
       # Serves the worklet file with proper content-type and caching headers
   ```

4. **Start the production server:**
   ```bash
   cd ..
   uvicorn src.main:app --host 0.0.0.0 --port 8000
   ```

### Production Checklist

- ✅ Run `npm run build` to create production bundle
- ✅ Verify `audio-processor.worklet.js` exists in `../static/`
- ✅ Backend serves worklet at `/audio-processor.worklet.js`
- ✅ Test in production environment before deploying
- ✅ Use HTTPS in production (required for microphone access)

### Common Deployment Issues

**Issue**: "Failed to load AudioWorklet module"
- **Cause**: Worklet file not accessible at `/audio-processor.worklet.js`
- **Solution**: Verify backend route handler exists and worklet file is in static directory

**Issue**: "Microphone not working in production"
- **Cause**: Non-HTTPS connection (except localhost)
- **Solution**: Deploy with HTTPS certificate or test on localhost

**Issue**: "CORS errors in console"
- **Cause**: Frontend and backend on different domains without CORS configured
- **Solution**: Configure CORS headers in FastAPI backend

## Troubleshooting

### Microphone not working
- Check browser permissions
- Ensure HTTPS or localhost (required for microphone access)
- Try a different browser
- Check system microphone settings

### WebSocket connection fails
- Verify server is running
- Check WebSocket URL is correct
- Check browser console for error messages
- Ensure no firewall blocking WebSocket connections

### Audio quality issues
- Adjust `targetSampleRate` if needed
- Check microphone quality
- Verify network bandwidth for WebSocket
- Monitor browser console for dropped chunks

### VAD not detecting speech
- Lower `energyThreshold` for more sensitivity
- Reduce `speechFrames` for faster detection
- Check microphone input levels
- Verify VAD is started before speaking

## Future Enhancements

Potential improvements for production use:

1. **Reconnection logic**: Automatic WebSocket reconnection on disconnect
2. **Adaptive buffering**: Dynamic buffer size based on network conditions
3. **Echo cancellation**: Advanced echo cancellation for full-duplex audio
4. **Compression**: Audio compression for bandwidth efficiency
5. **Recording history**: Save and replay conversations
6. **Visual feedback**: Audio level meters, waveform visualization
7. **Multiple audio sources**: Support for different audio inputs

## License

Part of the Agentic Insurance project.
