/**
 * Basic tests for AudioPlayer service.
 * 
 * These tests verify the core functionality of the AudioPlayer class.
 * To run these tests, copy them into a test runner or execute manually in browser console.
 */

import { AudioPlayer } from '../services/AudioPlayer';
import { WebSocketManager } from '../services/WebSocketManager';

/**
 * Test AudioPlayer initialization.
 * 
 * Verifies that the AudioPlayer can be instantiated with required configuration.
 */
export function testAudioPlayerInitialization(): void {
  console.log('TEST: AudioPlayer initialization');
  
  const webSocketManager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const player = new AudioPlayer({
    sampleRate: 16000,
    webSocketManager,
    bufferSeconds: 0.5,
  });
  
  if (!player) {
    throw new Error('Failed to create AudioPlayer instance');
  }
  
  if (player.getIsPlaying()) {
    throw new Error('Player should not be playing on initialization');
  }
  
  console.log('PASS: AudioPlayer initialization');
}

/**
 * Test AudioPlayer with custom configuration.
 * 
 * Verifies that the AudioPlayer accepts custom configuration options.
 */
export function testAudioPlayerCustomConfig(): void {
  console.log('TEST: AudioPlayer custom configuration');
  
  const webSocketManager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const customConfig = {
    sampleRate: 16000,
    webSocketManager,
    bufferSeconds: 0.5,
  };
  
  const player = new AudioPlayer(customConfig);
  
  if (!player) {
    throw new Error('Failed to create AudioPlayer with custom config');
  }
  
  if (player.getIsPlaying()) {
    throw new Error('Player should not be playing on initialization');
  }
  
  console.log('PASS: AudioPlayer custom configuration');
}

/**
 * Test AudioPlayer state management.
 * 
 * Verifies that the getIsPlaying method returns correct state.
 */
export function testAudioPlayerStateManagement(): void {
  console.log('TEST: AudioPlayer state management');
  
  const webSocketManager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const player = new AudioPlayer({
    sampleRate: 16000,
    webSocketManager,
    bufferSeconds: 0.5,
  });
  
  const initialState = player.getIsPlaying();
  if (initialState !== false) {
    throw new Error('Initial state should be false');
  }
  
  console.log('PASS: AudioPlayer state management');
}

/**
 * Test AudioPlayer callback registration.
 * 
 * Verifies that playback state callbacks can be registered and removed.
 */
export function testAudioPlayerCallbackRegistration(): void {
  console.log('TEST: AudioPlayer callback registration');
  
  const webSocketManager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const player = new AudioPlayer({
    sampleRate: 16000,
    webSocketManager,
    bufferSeconds: 0.5,
  });
  
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const testCallback = (_isPlaying: boolean) => {
    // Callback function for testing registration
  };
  
  player.onPlaybackStateChange(testCallback);
  player.offPlaybackStateChange(testCallback);
  
  console.log('PASS: AudioPlayer callback registration');
}

/**
 * Run all AudioPlayer tests.
 * 
 * Executes all test functions and reports results.
 */
export function runAudioPlayerTests(): void {
  console.log('=== Running AudioPlayer Tests ===');
  
  try {
    testAudioPlayerInitialization();
    testAudioPlayerCustomConfig();
    testAudioPlayerStateManagement();
    testAudioPlayerCallbackRegistration();
    console.log('=== All AudioPlayer Tests Passed ===');
  } catch (error) {
    console.error('=== AudioPlayer Tests Failed ===', error);
    throw error;
  }
}

// Export for manual execution
if (typeof window !== 'undefined') {
  (window as any).runAudioPlayerTests = runAudioPlayerTests;
}
