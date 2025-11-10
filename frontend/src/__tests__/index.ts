/**
 * Test suite index for audio services.
 * 
 * This module exports all test functions for manual execution.
 * To run tests in browser console:
 * 1. Build the application
 * 2. Open browser console
 * 3. Execute: runAllTests()
 */

import { runAudioRecorderTests } from './AudioRecorder.test';
import { runAudioPlayerTests } from './AudioPlayer.test';
import { runVADTests } from './VoiceActivityDetector.test';
import { runVADIntegrationTests } from './VoiceActivityIntegration.test';

/**
 * Run all audio service tests.
 * 
 * Executes test suites for AudioRecorder, AudioPlayer, VoiceActivityDetector, and VAD integration.
 */
export function runAllTests(): void {
  console.log('========================================');
  console.log('Running All Audio Service Tests');
  console.log('========================================');
  
  try {
    runAudioRecorderTests();
    runAudioPlayerTests();
    runVADTests();
    runVADIntegrationTests();
    
    console.log('========================================');
    console.log('All Tests Passed Successfully!');
    console.log('========================================');
  } catch (error) {
    console.error('========================================');
    console.error('Test Suite Failed');
    console.error('========================================');
    throw error;
  }
}

// Export for manual execution in browser
if (typeof window !== 'undefined') {
  (window as any).runAllTests = runAllTests;
}
