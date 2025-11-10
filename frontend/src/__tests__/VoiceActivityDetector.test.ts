/**
 * Basic tests for VoiceActivityDetector service.
 * 
 * These tests verify the core functionality of the VoiceActivityDetector class.
 * To run these tests, copy them into a test runner or execute manually in browser console.
 */

import { VoiceActivityDetector } from '../services/VoiceActivityDetector';

/**
 * Test VoiceActivityDetector initialization.
 * 
 * Verifies that the VoiceActivityDetector can be instantiated with default configuration.
 */
export function testVADInitialization(): void {
  console.log('TEST: VoiceActivityDetector initialization');
  
  const vad = new VoiceActivityDetector();
  
  if (!vad) {
    throw new Error('Failed to create VoiceActivityDetector instance');
  }
  
  if (vad.getIsRunning()) {
    throw new Error('VAD should not be running on initialization');
  }
  
  if (vad.getIsSpeaking()) {
    throw new Error('VAD should not detect speech on initialization');
  }
  
  console.log('PASS: VoiceActivityDetector initialization');
}

/**
 * Test VoiceActivityDetector with custom configuration.
 * 
 * Verifies that the VoiceActivityDetector accepts custom configuration options.
 */
export function testVADCustomConfig(): void {
  console.log('TEST: VoiceActivityDetector custom configuration');
  
  const customConfig = {
    energyThreshold: 0.02,
    speechFrames: 5,
    silenceFrames: 15,
    sampleRate: 16000,
    fftSize: 4096,
  };
  
  const vad = new VoiceActivityDetector(customConfig);
  
  if (!vad) {
    throw new Error('Failed to create VoiceActivityDetector with custom config');
  }
  
  if (vad.getIsRunning()) {
    throw new Error('VAD should not be running on initialization');
  }
  
  console.log('PASS: VoiceActivityDetector custom configuration');
}

/**
 * Test VoiceActivityDetector state management.
 * 
 * Verifies that state methods return correct values.
 */
export function testVADStateManagement(): void {
  console.log('TEST: VoiceActivityDetector state management');
  
  const vad = new VoiceActivityDetector();
  
  const isRunning = vad.getIsRunning();
  if (isRunning !== false) {
    throw new Error('Initial running state should be false');
  }
  
  const isSpeaking = vad.getIsSpeaking();
  if (isSpeaking !== false) {
    throw new Error('Initial speaking state should be false');
  }
  
  console.log('PASS: VoiceActivityDetector state management');
}

/**
 * Test VoiceActivityDetector callback registration.
 * 
 * Verifies that speech detection callbacks can be registered and removed.
 */
export function testVADCallbackRegistration(): void {
  console.log('TEST: VoiceActivityDetector callback registration');
  
  const vad = new VoiceActivityDetector();
  
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const testCallback = (_isSpeaking: boolean) => {
    // Callback function for testing registration
  };
  
  vad.onSpeechDetected(testCallback);
  vad.offSpeechDetected(testCallback);
  
  console.log('PASS: VoiceActivityDetector callback registration');
}

/**
 * Run all VoiceActivityDetector tests.
 * 
 * Executes all test functions and reports results.
 */
export function runVADTests(): void {
  console.log('=== Running VoiceActivityDetector Tests ===');
  
  try {
    testVADInitialization();
    testVADCustomConfig();
    testVADStateManagement();
    testVADCallbackRegistration();
    console.log('=== All VoiceActivityDetector Tests Passed ===');
  } catch (error) {
    console.error('=== VoiceActivityDetector Tests Failed ===', error);
    throw error;
  }
}

// Export for manual execution
if (typeof window !== 'undefined') {
  (window as any).runVADTests = runVADTests;
}
