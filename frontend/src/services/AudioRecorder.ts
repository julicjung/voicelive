import { WebSocketManager } from './WebSocketManager';

/**
 * Audio recorder service for capturing and processing voice audio.
 * 
 * This service handles:
 * - Recording audio from the microphone using MediaRecorder API
 * - Downmixing stereo to mono
 * - Resampling from 48kHz to 16kHz for voice quality
 * - Processing audio in 20ms chunks (320 bytes at 16kHz, mono, 16-bit PCM)
 * - Encoding audio chunks as Base64
 * - Sending audio chunks via shared WebSocket as JSON messages following VoiceLive API protocol
 */

/**
 * Configuration options for the audio recorder.
 */
export interface AudioRecorderConfig {
  /**
   * Target sample rate in Hz (default: 16000 for voice)
   */
  targetSampleRate: number;
  
  /**
   * Chunk duration in milliseconds (default: 20ms)
   */
  chunkDurationMs: number;
  
  /**
   * Shared WebSocket manager for sending audio data
   */
  webSocketManager: WebSocketManager;
}

/**
 * AudioRecorder class for capturing and processing microphone audio.
 * 
 * Features:
 * - Captures audio using MediaRecorder API
 * - Processes audio using Web Audio API and AudioWorklet
 * - Downmixes stereo to mono
 * - Resamples to 16kHz for voice
 * - Encodes as Base64 for transmission
 * - Sends 20ms chunks via shared WebSocket as JSON messages
 */
export class AudioRecorder {
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private stream: MediaStream | null = null;
  private config: Required<AudioRecorderConfig>;
  private isRecording = false;

  /**
   * Creates a new AudioRecorder instance.
   * 
   * @param config - Configuration options for the recorder
   */
  constructor(config: AudioRecorderConfig) {
    this.config = {
      targetSampleRate: config.targetSampleRate || 16000,
      chunkDurationMs: config.chunkDurationMs || 20,
      webSocketManager: config.webSocketManager,
    };
    
    this.log('INFO', `Initialized (sampleRate: ${this.config.targetSampleRate}Hz, chunk: ${this.config.chunkDurationMs}ms)`);
  }

  /**
   * Starts recording audio from the microphone.
   * 
   * Requests microphone access, sets up audio processing pipeline,
   * and begins capturing and sending audio chunks.
   * 
   * @returns Promise that resolves when recording starts successfully
   * @throws Error if microphone access is denied or setup fails
   */
  async startRecording(): Promise<void> {
    if (this.isRecording) {
      this.log('WARN', 'Already recording');
      return;
    }

    try {
      this.log('INFO', 'Starting recorder');
      
      // Request microphone access
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1, // Request mono directly if possible
          sampleRate: this.config.targetSampleRate,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      this.log('INFO', 'Microphone access granted');

      // Set up audio context with target sample rate
      this.audioContext = new AudioContext({
        sampleRate: this.config.targetSampleRate,
      });

      // Create source from media stream
      this.sourceNode = this.audioContext.createMediaStreamSource(this.stream);

      // Calculate chunk size for 20ms chunks
      const chunkSize = Math.floor(
        (this.config.targetSampleRate * this.config.chunkDurationMs) / 1000
      );

      // Load AudioWorklet module
      await this.audioContext.audioWorklet.addModule('/audio-processor.worklet.js');
      
      // Create AudioWorklet node
      this.workletNode = new AudioWorkletNode(this.audioContext, 'audio-processor', {
        processorOptions: {
          chunkSize: chunkSize
        }
      });

      // Set up message handler for audio chunks
      this.workletNode.port.onmessage = (event) => {
        if (event.data.type === 'audiodata') {
          this.processAudioChunk(event.data.data);
        } else if (event.data.type === 'log') {
          this.log(event.data.level, event.data.message);
        }
      };

      // Connect nodes: source -> worklet -> destination
      this.sourceNode.connect(this.workletNode);
      this.workletNode.connect(this.audioContext.destination);

      this.isRecording = true;
      this.log('INFO', 'Recording started successfully');
    } catch (error) {
      this.log('ERROR', 'Failed to start recording', error);
      await this.cleanup();
      throw error;
    }
  }

  /**
   * Stops recording audio and cleans up resources.
   * 
   * Disconnects audio nodes, closes WebSocket, and releases microphone.
   * 
   * @returns Promise that resolves when recording stops
   */
  async stopRecording(): Promise<void> {
    if (!this.isRecording) {
      this.log('WARN', 'Not recording');
      return;
    }

    this.log('INFO', 'Stopping recorder');
    this.isRecording = false;
    await this.cleanup();
  }

  /**
   * Checks if recording is currently active.
   * 
   * @returns true if recording is in progress, false otherwise
   */
  getIsRecording(): boolean {
    return this.isRecording;
  }

  /**
   * Processes an audio chunk and sends it via shared WebSocket.
   * 
   * Converts audio buffer to 16-bit PCM format, encodes as Base64,
   * and sends as JSON message following VoiceLive API protocol.
   * 
   * @param audioData - Float32Array containing the chunk data
   */
  private processAudioChunk(audioData: Float32Array): void {
    if (!this.config.webSocketManager.getIsConnected()) {
      return;
    }

    // Convert to 16-bit PCM
    const pcmData = this.convertToPCM16(audioData);

    // Convert to Base64
    const base64Audio = this.arrayBufferToBase64(pcmData.buffer);

    // Create VoiceLive API message
    const message = {
      type: 'input_audio_buffer.append',
      audio: base64Audio,
    };

    // Send via WebSocket as JSON text
    try {
      this.config.webSocketManager.sendMessage(message);
    } catch (error) {
      this.log('ERROR', 'Failed to send audio chunk', error);
    }
  }

  /**
   * Converts Float32 audio data to 16-bit PCM format.
   * 
   * @param float32Array - Input audio data in Float32 format (-1.0 to 1.0)
   * @returns Int16Array containing 16-bit PCM data
   */
  private convertToPCM16(float32Array: Float32Array): Int16Array {
    const pcm16 = new Int16Array(float32Array.length);
    
    for (let i = 0; i < float32Array.length; i++) {
      // Clamp to [-1, 1] range
      const sample = Math.max(-1, Math.min(1, float32Array[i]));
      
      // Convert to 16-bit integer
      pcm16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
    
    return pcm16;
  }

  /**
   * Converts an ArrayBuffer to a Base64 encoded string.
   * 
   * @param buffer - The ArrayBuffer to encode
   * @returns Base64 encoded string
   */
  private arrayBufferToBase64(buffer: ArrayBufferLike): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const len = bytes.byteLength;
    
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    
    return btoa(binary);
  }

  /**
   * Cleans up all resources used by the recorder.
   * 
   * Disconnects audio nodes and stops media stream.
   */
  private async cleanup(): Promise<void> {
    // Disconnect and clean up audio nodes
    if (this.workletNode) {
      this.workletNode.disconnect();
      this.workletNode.port.close();
      this.workletNode = null;
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.audioContext && this.audioContext.state !== 'closed') {
      await this.audioContext.close();
      this.audioContext = null;
    }

    // Stop media stream
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    this.log('INFO', 'Cleanup completed');
  }

  /**
   * Logs a message with consistent format: [AUDIO_RECORDER] Level: Message
   * 
   * @param level - Log level (INFO, WARN, ERROR)
   * @param message - Log message
   * @param data - Optional additional data to log
   */
  private log(level: string, message: string, data?: unknown): void {
    const logMessage = `[AUDIO_RECORDER] ${level}: ${message}`;
    
    switch (level) {
      case 'INFO':
        console.log(logMessage, data !== undefined ? data : '');
        break;
      case 'WARN':
        console.warn(logMessage, data !== undefined ? data : '');
        break;
      case 'ERROR':
        console.error(logMessage, data !== undefined ? data : '');
        break;
    }
  }
}
