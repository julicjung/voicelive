/**
 * AudioWorklet processor for capturing and processing audio chunks.
 * 
 * This processor runs in the audio worklet thread and handles:
 * - Processing audio in configurable chunk sizes
 * - Sending audio data to the main thread via message port
 * 
 * The processor receives audio frames and accumulates them until
 * a complete chunk is ready, then sends it to the main thread.
 */
class AudioProcessor extends AudioWorkletProcessor {
  /**
   * Creates a new AudioProcessor instance.
   * 
   * @param {object} options - Processor options
   */
  constructor(options) {
    super();
    
    // Get chunk size from processor options
    this.chunkSize = options.processorOptions?.chunkSize || 320;
    
    // Buffer to accumulate audio samples
    this.buffer = new Float32Array(this.chunkSize);
    this.bufferIndex = 0;
    
    // Log initialization
    this.port.postMessage({
      type: 'log',
      level: 'INFO',
      message: `AudioProcessor initialized with chunk size: ${this.chunkSize}`
    });
  }

  /**
   * Processes audio data.
   * 
   * Called by the audio system for each quantum of audio (128 frames).
   * Accumulates audio samples and sends complete chunks to the main thread.
   * 
   * @param {Float32Array[][]} inputs - Input audio data
   * @param {Float32Array[][]} outputs - Output audio data (unused)
   * @param {object} parameters - Audio parameters (unused)
   * @returns {boolean} true to keep processor alive
   */
  process(inputs, outputs, parameters) {
    // Get the first input (microphone)
    const input = inputs[0];
    
    // If no input or no channels, continue processing
    if (!input || input.length === 0) {
      return true;
    }
    
    // Get the first channel (mono)
    const channelData = input[0];
    
    // Process each sample
    for (let i = 0; i < channelData.length; i++) {
      this.buffer[this.bufferIndex++] = channelData[i];
      
      // When buffer is full, send it to main thread
      if (this.bufferIndex >= this.chunkSize) {
        // Create a copy of the buffer to send
        const chunk = new Float32Array(this.buffer);
        
        // Send chunk to main thread
        this.port.postMessage({
          type: 'audiodata',
          data: chunk
        });
        
        // Reset buffer
        this.bufferIndex = 0;
      }
    }
    
    // Keep processor alive
    return true;
  }
}

// Register the processor
registerProcessor('audio-processor', AudioProcessor);
