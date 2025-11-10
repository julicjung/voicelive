/**
 * Audio services for recording, playback, and voice activity detection.
 * 
 * This module exports:
 * - WebSocketManager: Service for managing shared WebSocket connections
 * - AudioRecorder: Service for capturing and processing voice audio
 * - AudioPlayer: Service for receiving and playing audio
 * - VoiceActivityDetector: Service for detecting speech activity
 */

export { WebSocketManager } from './WebSocketManager';
export type { WebSocketManagerConfig, MessageHandler } from './WebSocketManager';

export { AudioRecorder } from './AudioRecorder';
export type { AudioRecorderConfig } from './AudioRecorder';

export { AudioPlayer } from './AudioPlayer';
export type { AudioPlayerConfig, PlaybackStateCallback } from './AudioPlayer';

export { VoiceActivityDetector } from './VoiceActivityDetector';
export type { VoiceActivityDetectorConfig, SpeechDetectionCallback } from './VoiceActivityDetector';
