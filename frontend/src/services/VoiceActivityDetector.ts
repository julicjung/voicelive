/**
 * Voice Activity Detection (VAD) service for detecting when user is speaking.
 * 
 * This service handles:
 * - Real-time analysis of audio input
 * - Detection of speech vs silence
 * - Triggering callbacks when speech starts/stops
 * - Integration with audio interruption handling
 * 
 * CRITICAL DESIGN REQUIREMENT:
 * This VAD must NEVER be triggered by the assistant's audio playback.
 * This is achieved through:
 * 1. Browser's native echo cancellation on the microphone input
 * 2. Raw audio buffer analysis using RMS (Root Mean Square)
 * 3. Proper audio graph isolation (VAD input is separate from audio output)
 * 4. ScriptProcessorNode analyzing echo-cancelled microphone data
 * 
 * The VAD remains active throughout the conversation to enable natural
 * interruption - users can speak at any time to stop the assistant's audio.
 */

/**
 * Configuration options for voice activity detection.
 */
export interface VoiceActivityDetectorConfig {
  /**
   * Minimum energy threshold for speech detection (default: 0.01)
   * Higher values make detection less sensitive
   */
  energyThreshold: number;
  
  /**
   * Number of consecutive frames above threshold to trigger speech (default: 3)
   */
  speechFrames: number;
  
  /**
   * Number of consecutive frames below threshold to trigger silence (default: 10)
   */
  silenceFrames: number;
  
  /**
   * Sample rate for analysis in Hz (default: 16000)
   */
  sampleRate: number;
  
  /**
   * FFT size for frequency analysis (default: 2048)
   * Must be a power of 2
   */
  fftSize: number;
}

/**
 * Callback function type for speech detection events.
 * 
 * @param isSpeaking - true when speech detected, false when silence detected
 */
export type SpeechDetectionCallback = (isSpeaking: boolean) => void;

/**
 * VoiceActivityDetector class for detecting speech in audio input.
 * 
 * Features:
 * - Real-time energy-based speech detection
 * - Configurable sensitivity and timing
 * - Callbacks for speech start/stop events
 * - Decay-based frame counting for reliability
 * - Suitable for interruption handling
 * 
 * Frame Counting Logic:
 * - When speech detected: Increment speechFrameCount
 * - When silence detected: Decrement speechFrameCount (decay instead of reset)
 * - This provides tolerance for natural speech volume variations
 * - Prevents false negatives from brief dips between syllables
 */
export class VoiceActivityDetector {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private config: VoiceActivityDetectorConfig;
  private isRunning = false;
  private isSpeaking = false;
  private speechFrameCount = 0;
  private silenceFrameCount = 0;
  private animationFrameId: number | null = null;
  private callbacks: SpeechDetectionCallback[] = [];

  /**
   * Creates a new VoiceActivityDetector instance.
   * 
   * @param config - Configuration options for the detector
   */
  constructor(config: Partial<VoiceActivityDetectorConfig> = {}) {
    this.config = {
      energyThreshold: config.energyThreshold || 0.01,
      speechFrames: config.speechFrames || 3,
      silenceFrames: config.silenceFrames || 10,
      sampleRate: config.sampleRate || 16000,
      fftSize: config.fftSize || 512, // Smaller FFT = faster analysis (was 2048)
    };
    
    this.log('INFO', `Initialized (threshold: ${this.config.energyThreshold}, speechFrames: ${this.config.speechFrames})`);
  }

  /**
   * Starts voice activity detection.
   * 
   * Requests microphone access and begins monitoring for speech.
   * 
   * @returns Promise that resolves when detection starts
   * @throws Error if microphone access is denied or setup fails
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      this.log('WARN', 'Already running');
      return;
    }

    try {
      this.log('INFO', 'Starting VAD');
      
      // Request microphone access with aggressive echo cancellation
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: { ideal: true },
          noiseSuppression: { ideal: true },
          autoGainControl: { ideal: true },
          // Additional constraints to help with echo cancellation
          sampleRate: { ideal: this.config.sampleRate },
          channelCount: { ideal: 1 },
        },
      });

      // Create audio context
      this.audioContext = new AudioContext({
        sampleRate: this.config.sampleRate,
      });

      // Create analyser node for real-time audio analysis
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = this.config.fftSize;
      this.analyser.smoothingTimeConstant = 0; // No smoothing for VAD - we want immediate response

      // Create source from media stream
      this.sourceNode = this.audioContext.createMediaStreamSource(this.stream);
      
      // Connect: source -> analyser
      this.sourceNode.connect(this.analyser);
      
      // CRITICAL: We do NOT connect analyser to audioContext.destination
      // AnalyserNode does not require destination connection to work
      // This prevents the microphone input from being played back through speakers
      
      this.isRunning = true;
      this.analyzeAudio(); // Start the analysis loop
      
      this.log('INFO', 'VAD started successfully');
    } catch (error) {
      this.log('ERROR', 'Failed to start VAD', error);
      await this.cleanup();
      throw error;
    }
  }

  /**
   * Stops voice activity detection and cleans up resources.
   * 
   * @returns Promise that resolves when detection stops
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      this.log('WARN', 'Not running');
      return;
    }

    this.log('INFO', 'Stopping VAD');
    this.isRunning = false;
    
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    
    await this.cleanup();
  }

  /**
   * Checks if voice activity detection is currently running.
   * 
   * @returns true if VAD is running, false otherwise
   */
  getIsRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Checks if speech is currently detected.
   * 
   * @returns true if user is speaking, false otherwise
   */
  getIsSpeaking(): boolean {
    return this.isSpeaking;
  }

  /**
   * Registers a callback for speech detection events.
   * 
   * @param callback - Function to call when speech starts or stops
   */
  onSpeechDetected(callback: SpeechDetectionCallback): void {
    this.callbacks.push(callback);
  }

  /**
   * Removes a previously registered speech detection callback.
   * 
   * @param callback - The callback function to remove
   */
  offSpeechDetected(callback: SpeechDetectionCallback): void {
    const index = this.callbacks.indexOf(callback);
    if (index !== -1) {
      this.callbacks.splice(index, 1);
    }
  }

  /**
   * Continuously analyzes audio for speech detection using time-domain data.
   * 
   * Uses RMS (Root Mean Square) calculation on time-domain samples,
   * which directly represents the audio waveform amplitude. This is more
   * reliable for voice activity detection than frequency analysis.
   * 
   * Uses requestAnimationFrame for efficient, non-blocking analysis loop.
   */
  private analyzeAudio(): void {
    if (!this.isRunning || !this.analyser) {
      return;
    }

    // Get time-domain data (raw waveform)
    const bufferLength = this.analyser.fftSize;
    const dataArray = new Uint8Array(bufferLength);
    this.analyser.getByteTimeDomainData(dataArray);

    // Calculate RMS energy from time-domain data
    // Time-domain data is centered at 128 (for Uint8Array), so we need to normalize
    let sumSquares = 0;
    for (let i = 0; i < bufferLength; i++) {
      const normalized = (dataArray[i] - 128) / 128; // Convert to -1 to 1 range
      sumSquares += normalized * normalized;
    }
    const rms = Math.sqrt(sumSquares / bufferLength);
    
    // Remove periodic debug logging - too noisy
    // Only log speech detection events
    
    // Detect speech based on RMS threshold
    const isCurrentlySpeaking = rms > this.config.energyThreshold;

    if (isCurrentlySpeaking) {
      this.speechFrameCount++;
      this.silenceFrameCount = 0;

      // Trigger speech detection after consecutive frames
      if (!this.isSpeaking && this.speechFrameCount >= this.config.speechFrames) {
        this.isSpeaking = true;
        this.log('INFO', `User started speaking (RMS: ${rms.toFixed(4)})`);
        this.notifyCallbacks(true);
      }
    } else {
      // Use decay instead of hard reset to tolerate brief dips in volume
      // This prevents natural speech variations from resetting the counter
      if (this.speechFrameCount > 0) {
        this.speechFrameCount = Math.max(0, this.speechFrameCount - 1);
      }
      this.silenceFrameCount++;

      // Trigger silence detection after consecutive frames
      if (this.isSpeaking && this.silenceFrameCount >= this.config.silenceFrames) {
        this.isSpeaking = false;
        this.log('INFO', 'User stopped speaking');
        this.notifyCallbacks(false);
      }
    }

    // Continue analysis loop
    this.animationFrameId = requestAnimationFrame(() => this.analyzeAudio());
  }

  /**
   * Notifies all registered callbacks about speech detection event.
   * 
   * @param isSpeaking - Current speech detection state
   */
  private notifyCallbacks(isSpeaking: boolean): void {
    this.callbacks.forEach((callback) => {
      try {
        callback(isSpeaking);
      } catch (error) {
        this.log('ERROR', 'Error in speech detection callback', error);
      }
    });
  }

  /**
   * Cleans up all resources used by the detector.
   * 
   * Disconnects audio nodes and stops media stream.
   */
  private async cleanup(): Promise<void> {
    // Disconnect and clean up audio nodes
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.analyser) {
      this.analyser.disconnect();
      this.analyser = null;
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

    // Reset state
    this.isSpeaking = false;
    this.speechFrameCount = 0;
    this.silenceFrameCount = 0;

    this.log('INFO', 'Cleanup completed');
  }

  /**
   * Logs a message with consistent format: [VAD] Level: Message
   * 
   * @param level - Log level (INFO, WARN, ERROR)
   * @param message - Log message
   * @param data - Optional additional data to log
   */
  private log(level: string, message: string, data?: unknown): void {
    const logMessage = `[VAD] ${level}: ${message}`;
    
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
