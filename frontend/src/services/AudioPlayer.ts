import { WebSocketManager } from './WebSocketManager';

/**
 * Audio player service for receiving and playing audio from the server.
 * 
 * This service handles:
 * - Receiving audio data via shared WebSocket
 * - Queuing audio chunks for smooth playback
 * - Playing audio using Web Audio API
 * - Handling interruptions and playback control
 */

/**
 * Configuration options for the audio player.
 */
export interface AudioPlayerConfig {
  /**
   * Sample rate for playback in Hz (default: 16000)
   */
  sampleRate: number;
  
  /**
   * Shared WebSocket manager for receiving audio data
   */
  webSocketManager: WebSocketManager;
  
  /**
   * Buffer size for audio queue in seconds (default: 0.5)
   */
  bufferSeconds: number;
}

/**
 * Callback function type for playback state changes.
 * 
 * @param isPlaying - true if audio is currently playing, false otherwise
 */
export type PlaybackStateCallback = (isPlaying: boolean) => void;

/**
 * AudioPlayer class for receiving and playing audio from WebSocket.
 * 
 * Features:
 * - Receives audio chunks via shared WebSocket
 * - Buffers audio for smooth playback
 * - Uses Web Audio API for playback
 * - Supports interruption and resume
 */
export class AudioPlayer {
  private audioContext: AudioContext | null = null;
  private config: Required<AudioPlayerConfig>;
  private isPlaying = false;
  private currentSourceNode: AudioBufferSourceNode | null = null;
  private scheduledSourceNodes: Set<AudioBufferSourceNode> = new Set(); // Track all scheduled nodes for interruption
  private playbackStateCallbacks: PlaybackStateCallback[] = [];
  private messageHandler: ((message: Record<string, unknown>) => void) | null = null;
  private nextScheduledTime = 0; // Track when the next chunk should start playing
  private gainNode: GainNode | null = null; // For instant volume fade-out on interruption
  private chunkCounter = 0; // Track chunk sequence for debugging

  /**
   * Creates a new AudioPlayer instance.
   * 
   * @param config - Configuration options for the player
   */
  constructor(config: AudioPlayerConfig) {
    this.config = {
      sampleRate: config.sampleRate || 16000,
      webSocketManager: config.webSocketManager,
      bufferSeconds: config.bufferSeconds || 0.5,
    };
    
    this.log('INFO', `Initialized (sampleRate: ${this.config.sampleRate}Hz, buffer: ${this.config.bufferSeconds}s)`);
  }

  /**
   * Starts the audio player and registers for audio messages.
   * 
   * Sets up audio context and message handler for receiving audio data.
   * 
   * @returns Promise that resolves when player is ready
   * @throws Error if setup fails
   */
  async start(): Promise<void> {
    try {
      this.log('INFO', 'Starting player');
      
      // Create audio context
      this.audioContext = new AudioContext({
        sampleRate: this.config.sampleRate,
      });

      // Create gain node for instant volume control (interruption fade-out)
      this.gainNode = this.audioContext.createGain();
      this.gainNode.connect(this.audioContext.destination);
      this.gainNode.gain.value = 1.0; // Start at full volume

      // Register message handler for audio events
      this.messageHandler = (message: Record<string, unknown>) => {
        this.handleAudioMessage(message);
      };
      this.config.webSocketManager.addMessageHandler(this.messageHandler);

      this.log('INFO', 'Started successfully');
    } catch (error) {
      this.log('ERROR', 'Failed to start', error);
      await this.cleanup();
      throw error;
    }
  }

  /**
   * Stops the audio player and cleans up resources.
   * 
   * Stops playback, closes WebSocket, and releases audio context.
   * 
   * @returns Promise that resolves when player is stopped
   */
  async stop(): Promise<void> {
    this.log('INFO', 'Stopping player');
    this.stopPlayback();
    await this.cleanup();
  }

  /**
   * Stops current audio playback immediately.
   * 
   * Used for interruption handling when user starts speaking.
   * Uses instant fade-out to avoid clicks/pops and stops all scheduled nodes.
   */
  stopPlayback(): void {
    this.log('INFO', `Interrupting playback (${this.scheduledSourceNodes.size} nodes queued)`);
    
    // Reset chunk counter for new response sequence
    this.chunkCounter = 0;
    
    // INSTANT fade-out to avoid clicks/pops (5ms)
    if (this.gainNode && this.audioContext) {
      const now = this.audioContext.currentTime;
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
      this.gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.005); // 5ms fade
      
      // Reset gain after fade
      setTimeout(() => {
        if (this.gainNode) {
          this.gainNode.gain.value = 1.0;
        }
      }, 10);
    }
    
    // Stop all scheduled source nodes to prevent queued audio from playing
    this.scheduledSourceNodes.forEach((sourceNode) => {
      try {
        sourceNode.stop();
        sourceNode.disconnect();
      } catch (error) {
        // Ignore errors from already-stopped nodes
      }
    });
    this.scheduledSourceNodes.clear();
    
    // Stop current source node
    if (this.currentSourceNode) {
      try {
        this.currentSourceNode.stop();
        this.currentSourceNode.disconnect();
      } catch (error) {
        // Ignore errors from already-stopped nodes
      }
      this.currentSourceNode = null;
    }
    
    // Reset scheduling time to current time so new audio can play immediately
    if (this.audioContext) {
      this.nextScheduledTime = this.audioContext.currentTime;
    }
    
    if (this.isPlaying) {
      this.isPlaying = false;
      this.notifyPlaybackStateChange(false);
      this.log('INFO', 'Playback interrupted successfully');
    }
  }

  /**
   * Checks if audio is currently playing.
   * 
   * @returns true if audio is playing, false otherwise
   */
  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Registers a callback for playback state changes.
   * 
   * @param callback - Function to call when playback state changes
   */
  onPlaybackStateChange(callback: PlaybackStateCallback): void {
    this.playbackStateCallbacks.push(callback);
  }

  /**
   * Removes a previously registered playback state callback.
   * 
   * @param callback - The callback function to remove
   */
  offPlaybackStateChange(callback: PlaybackStateCallback): void {
    const index = this.playbackStateCallbacks.indexOf(callback);
    if (index !== -1) {
      this.playbackStateCallbacks.splice(index, 1);
    }
  }

  /**
   * Handles incoming audio messages from WebSocket.
   * 
   * Processes messages containing base64-encoded PCM16 audio data.
   * 
   * @param message - The JSON message from the server
   */
  private handleAudioMessage(message: Record<string, unknown>): void {
    const messageType = message.type as string;
    
    // Handle response.audio.delta messages containing base64-encoded PCM16 audio
    if (messageType === 'response.audio.delta') {
      const audioBase64 = message.delta as string;
      if (audioBase64) {
        try {
          // Decode base64 to PCM16
          const pcmData = this.base64ToInt16Array(audioBase64);
          this.processAudioData(pcmData);
        } catch (error) {
          this.log('ERROR', 'Failed to decode audio chunk', error);
        }
      }
    }
  }

  /**
   * Converts a base64 string to Int16Array (16-bit PCM).
   * 
   * @param base64 - Base64 encoded audio data
   * @returns Int16Array containing PCM16 audio data
   */
  private base64ToInt16Array(base64: string): Int16Array {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    
    return new Int16Array(bytes.buffer);
  }

  /**
   * Processes incoming audio data from WebSocket.
   * 
   * Converts PCM data to audio buffer and plays it immediately.
   * Uses precise scheduling to ensure seamless playback without gaps.
   * 
   * @param data - Audio data as Int16Array (16-bit PCM)
   */
  private processAudioData(data: Int16Array): void {
    if (!this.audioContext) {
      this.log('ERROR', 'Cannot process audio: context not initialized');
      return;
    }

    this.chunkCounter++;
    const chunkId = this.chunkCounter;

    // Initialize playback timing if this is the first chunk
    if (!this.isPlaying) {
      this.isPlaying = true;
      // CRITICAL: Set nextScheduledTime with buffer to prevent immediate overlap
      // After interruption, ensure new audio starts slightly in the future
      const currentTime = this.audioContext.currentTime;
      this.nextScheduledTime = Math.max(this.nextScheduledTime, currentTime + 0.05);
      this.notifyPlaybackStateChange(true);
      this.log('INFO', `Playback started (chunk #${chunkId}, scheduled at ${this.nextScheduledTime.toFixed(3)}s)`);
    }

    // Schedule this chunk immediately
    this.scheduleChunk(data, chunkId);
  }

  /**
   * Schedules a single audio chunk for playback at the correct time.
   * 
   * @param pcmData - PCM audio data as Int16Array
   * @param chunkId - Optional chunk sequence number for debugging
   */
  private scheduleChunk(pcmData: Int16Array, chunkId?: number): void {
    if (!this.audioContext) {
      return;
    }

    // Convert PCM16 to Float32
    const float32Data = this.convertPCM16ToFloat32(pcmData);

    // Create audio buffer
    const audioBuffer = this.audioContext.createBuffer(
      1, // mono
      float32Data.length,
      this.config.sampleRate
    );

    // Copy data to buffer
    const channelData = audioBuffer.getChannelData(0);
    channelData.set(float32Data);

    // Create source node
    const sourceNode = this.audioContext.createBufferSource();
    sourceNode.buffer = audioBuffer;
    
    // Connect through gain node for instant volume control on interruption
    if (this.gainNode) {
      sourceNode.connect(this.gainNode);
    } else {
      sourceNode.connect(this.audioContext.destination);
    }

    // CRITICAL: Calculate start time and update nextScheduledTime IMMEDIATELY
    // This MUST happen synchronously to prevent race conditions when multiple
    // chunks arrive in rapid succession (e.g., after user interruption)
    const currentTime = this.audioContext.currentTime;
    const startTime = Math.max(this.nextScheduledTime, currentTime + 0.1);
    
    // Update next scheduled time BEFORE starting playback to prevent overlap
    // If we update after start(), rapid chunks will overlap
    const previousScheduledTime = this.nextScheduledTime;
    this.nextScheduledTime = startTime + audioBuffer.duration;
    
    const chunkLabel = chunkId ? `#${chunkId}` : '';
    this.log('INFO', `⏱️ Scheduling chunk ${chunkLabel}: start=${startTime.toFixed(3)}s, duration=${audioBuffer.duration.toFixed(3)}s, prevNext=${previousScheduledTime.toFixed(3)}s, newNext=${this.nextScheduledTime.toFixed(3)}s, current=${currentTime.toFixed(3)}s`);

    // Start at the scheduled time
    sourceNode.start(startTime);
    
    // Track this source node for potential interruption
    this.scheduledSourceNodes.add(sourceNode);

    // Clean up when chunk finishes
    sourceNode.onended = () => {
      this.scheduledSourceNodes.delete(sourceNode);
      if (this.currentSourceNode === sourceNode) {
        this.currentSourceNode = null;
      }
    };
    
    // Update current source reference (for interruption support)
    this.currentSourceNode = sourceNode;
  }

  /**
   * Converts 16-bit PCM data to Float32 format.
   * 
   * @param pcm16Array - Input audio data in 16-bit PCM format
   * @returns Float32Array containing normalized audio data (-1.0 to 1.0)
   */
  private convertPCM16ToFloat32(pcm16Array: Int16Array): Float32Array {
    const float32 = new Float32Array(pcm16Array.length);
    
    for (let i = 0; i < pcm16Array.length; i++) {
      // Convert from 16-bit integer to float [-1.0, 1.0]
      float32[i] = pcm16Array[i] / (pcm16Array[i] < 0 ? 0x8000 : 0x7fff);
    }
    
    return float32;
  }

  /**
   * Notifies all registered callbacks about playback state change.
   * 
   * @param isPlaying - Current playback state
   */
  private notifyPlaybackStateChange(isPlaying: boolean): void {
    this.playbackStateCallbacks.forEach((callback) => {
      try {
        callback(isPlaying);
      } catch (error) {
        this.log('ERROR', 'Error in playback state callback', error);
      }
    });
  }

  /**
   * Cleans up all resources used by the player.
   * 
   * Unregisters message handler and closes audio context.
   */
  private async cleanup(): Promise<void> {
    // Stop any ongoing playback
    this.stopPlayback();

    // Disconnect gain node
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }

    // Unregister message handler
    if (this.messageHandler) {
      this.config.webSocketManager.removeMessageHandler(this.messageHandler);
      this.messageHandler = null;
    }

    // Close audio context
    if (this.audioContext && this.audioContext.state !== 'closed') {
      await this.audioContext.close();
      this.audioContext = null;
    }

    this.log('INFO', 'Cleanup completed');
  }

  /**
   * Logs a message with consistent format: [AUDIO_PLAYER] Level: Message
   * 
   * @param level - Log level (INFO, WARN, ERROR)
   * @param message - Log message
   * @param data - Optional additional data to log
   */
  private log(level: string, message: string, data?: unknown): void {
    const logMessage = `[AUDIO_PLAYER] ${level}: ${message}`;
    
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
