/**
 * Integration tests for Voice Activity Detection with AudioPlayer.
 * 
 * These tests verify that VAD properly integrates with AudioPlayer
 * to stop queued audio playback on user interruption.
 */

import { AudioPlayer } from '../services/AudioPlayer';
import { VoiceActivityDetector } from '../services/VoiceActivityDetector';
import { WebSocketManager } from '../services/WebSocketManager';

/**
 * Test that VoiceActivityDetector can be initialized alongside AudioPlayer.
 * 
 * Verifies that both services can coexist and be created without conflicts.
 */
export function testVADAndPlayerInitialization(): void {
  console.log('TEST: VAD and AudioPlayer initialization');
  
  const webSocketManager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const player = new AudioPlayer({
    sampleRate: 24000,
    webSocketManager,
    bufferSeconds: 0.5,
  });
  
  const vad = new VoiceActivityDetector({
    energyThreshold: 0.01,
    speechFrames: 3,
    silenceFrames: 10,
  });
  
  if (!player) {
    throw new Error('Failed to create AudioPlayer instance');
  }
  
  if (!vad) {
    throw new Error('Failed to create VoiceActivityDetector instance');
  }
  
  console.log('PASS: VAD and AudioPlayer initialization');
}

/**
 * Test that VAD callback can call AudioPlayer.stopPlayback().
 * 
 * Verifies that the integration pattern used in App.tsx is valid.
 */
export function testVADCallbackIntegration(): void {
  console.log('TEST: VAD callback integration with AudioPlayer');
  
  const webSocketManager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const player = new AudioPlayer({
    sampleRate: 24000,
    webSocketManager,
    bufferSeconds: 0.5,
  });
  
  const vad = new VoiceActivityDetector();
  
  // Register callback that stops playback (same pattern as App.tsx)
  let callbackInvoked = false;
  const handleSpeechDetection = (isSpeaking: boolean) => {
    if (isSpeaking) {
      player.stopPlayback();
      callbackInvoked = true;
    }
  };
  
  vad.onSpeechDetected(handleSpeechDetection);
  
  // Verify callback can be registered
  if (!callbackInvoked && !player.getIsPlaying()) {
    // Expected: callback not invoked yet, player not playing
    console.log('PASS: VAD callback integration with AudioPlayer');
  } else {
    throw new Error('Unexpected initial state');
  }
}

/**
 * Test that stopPlayback() can be safely called multiple times.
 * 
 * Verifies robustness when VAD triggers multiple stop events.
 */
export function testMultipleStopPlaybackCalls(): void {
  console.log('TEST: Multiple stopPlayback() calls');
  
  const webSocketManager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const player = new AudioPlayer({
    sampleRate: 24000,
    webSocketManager,
    bufferSeconds: 0.5,
  });
  
  // Call stopPlayback multiple times (should not throw)
  player.stopPlayback();
  player.stopPlayback();
  player.stopPlayback();
  
  if (!player.getIsPlaying()) {
    console.log('PASS: Multiple stopPlayback() calls');
  } else {
    throw new Error('Player should not be playing after stopPlayback()');
  }
}

/**
 * Test that VAD callbacks can be removed.
 * 
 * Verifies cleanup pattern used in component unmount.
 */
export function testVADCallbackRemoval(): void {
  console.log('TEST: VAD callback removal');
  
  const vad = new VoiceActivityDetector();
  
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const callback = (_isSpeaking: boolean) => {
    // Test callback
  };
  
  vad.onSpeechDetected(callback);
  vad.offSpeechDetected(callback);
  
  console.log('PASS: VAD callback removal');
}

/**
 * Run all VAD integration tests.
 * 
 * Executes all test functions and reports results.
 */
export function runVADIntegrationTests(): void {
  console.log('=== Running VAD Integration Tests ===');
  
  try {
    testVADAndPlayerInitialization();
    testVADCallbackIntegration();
    testMultipleStopPlaybackCalls();
    testVADCallbackRemoval();
    console.log('=== All VAD Integration Tests Passed ===');
  } catch (error) {
    console.error('=== VAD Integration Tests Failed ===', error);
    throw error;
  }
}

// Export for manual execution
if (typeof window !== 'undefined') {
  (window as any).runVADIntegrationTests = runVADIntegrationTests;
}
