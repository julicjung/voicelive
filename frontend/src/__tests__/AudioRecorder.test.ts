/**
 * Basic tests for AudioRecorder service.
 * 
 * These tests verify the core functionality of the AudioRecorder class.
 * To run these tests, copy them into a test runner or execute manually in browser console.
 */

import { AudioRecorder } from '../services/AudioRecorder';
import { WebSocketManager } from '../services/WebSocketManager';

/**
 * Test AudioRecorder initialization.
 * 
 * Verifies that the AudioRecorder can be instantiated with required configuration.
 */
export function testAudioRecorderInitialization(): void {
  console.log('TEST: AudioRecorder initialization');
  
  const webSocketManager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const recorder = new AudioRecorder({
    targetSampleRate: 16000,
    chunkDurationMs: 20,
    webSocketManager,
  });
  
  if (!recorder) {
    throw new Error('Failed to create AudioRecorder instance');
  }
  
  if (recorder.getIsRecording()) {
    throw new Error('Recorder should not be recording on initialization');
  }
  
  console.log('PASS: AudioRecorder initialization');
}

/**
 * Test AudioRecorder with custom configuration.
 * 
 * Verifies that the AudioRecorder accepts custom configuration options.
 */
export function testAudioRecorderCustomConfig(): void {
  console.log('TEST: AudioRecorder custom configuration');
  
  const webSocketManager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const customConfig = {
    targetSampleRate: 16000,
    chunkDurationMs: 20,
    webSocketManager,
  };
  
  const recorder = new AudioRecorder(customConfig);
  
  if (!recorder) {
    throw new Error('Failed to create AudioRecorder with custom config');
  }
  
  if (recorder.getIsRecording()) {
    throw new Error('Recorder should not be recording on initialization');
  }
  
  console.log('PASS: AudioRecorder custom configuration');
}

/**
 * Test AudioRecorder state management.
 * 
 * Verifies that the getIsRecording method returns correct state.
 */
export function testAudioRecorderStateManagement(): void {
  console.log('TEST: AudioRecorder state management');
  
  const webSocketManager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const recorder = new AudioRecorder({
    targetSampleRate: 16000,
    chunkDurationMs: 20,
    webSocketManager,
  });
  
  const initialState = recorder.getIsRecording();
  if (initialState !== false) {
    throw new Error('Initial state should be false');
  }
  
  console.log('PASS: AudioRecorder state management');
}

/**
 * Test AudioRecorder uses AudioWorklet architecture.
 * 
 * Verifies that the AudioRecorder is set up to use AudioWorklet
 * by checking that AudioWorklet API is available.
 */
export function testAudioRecorderWorkletSupport(): void {
  console.log('TEST: AudioRecorder AudioWorklet support');
  
  // Check if AudioWorklet is supported in the environment
  if (typeof AudioContext === 'undefined') {
    console.log('SKIP: AudioContext not available in this environment');
    return;
  }
  
  const context = new AudioContext();
  if (typeof context.audioWorklet === 'undefined') {
    throw new Error('AudioWorklet is not supported in this browser');
  }
  
  context.close();
  console.log('PASS: AudioRecorder AudioWorklet support');
}

/**
 * Run all AudioRecorder tests.
 * 
 * Executes all test functions and reports results.
 */
export function runAudioRecorderTests(): void {
  console.log('=== Running AudioRecorder Tests ===');
  
  try {
    testAudioRecorderInitialization();
    testAudioRecorderCustomConfig();
    testAudioRecorderStateManagement();
    testAudioRecorderWorkletSupport();
    console.log('=== All AudioRecorder Tests Passed ===');
  } catch (error) {
    console.error('=== AudioRecorder Tests Failed ===', error);
    throw error;
  }
}

// Export for manual execution
if (typeof window !== 'undefined') {
  (window as any).runAudioRecorderTests = runAudioRecorderTests;
}
