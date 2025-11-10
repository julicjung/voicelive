/**
 * Basic tests for WebSocketManager service.
 * 
 * These tests verify the core functionality of the WebSocketManager class.
 */

import { WebSocketManager } from '../services/WebSocketManager';

/**
 * Test WebSocketManager initialization.
 * 
 * Verifies that the WebSocketManager can be instantiated with default configuration.
 */
export function testWebSocketManagerInitialization(): void {
  console.log('TEST: WebSocketManager initialization');
  
  const manager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  if (!manager) {
    throw new Error('Failed to create WebSocketManager instance');
  }
  
  if (manager.getIsConnected()) {
    throw new Error('Manager should not be connected on initialization');
  }
  
  console.log('PASS: WebSocketManager initialization');
}

/**
 * Test WebSocketManager with custom configuration.
 * 
 * Verifies that the WebSocketManager accepts custom configuration options.
 */
export function testWebSocketManagerCustomConfig(): void {
  console.log('TEST: WebSocketManager custom configuration');
  
  const customConfig = {
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
    reconnectDelayMs: 2000,
    maxReconnectAttempts: 10,
  };
  
  const manager = new WebSocketManager(customConfig);
  
  if (!manager) {
    throw new Error('Failed to create WebSocketManager with custom config');
  }
  
  if (manager.getIsConnected()) {
    throw new Error('Manager should not be connected on initialization');
  }
  
  console.log('PASS: WebSocketManager custom configuration');
}

/**
 * Test WebSocketManager message handler registration.
 * 
 * Verifies that message handlers can be registered and removed.
 */
export function testWebSocketManagerMessageHandlers(): void {
  console.log('TEST: WebSocketManager message handler registration');
  
  const manager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const testHandler = (_message: Record<string, unknown>) => {
    // Test handler function
  };
  
  manager.addMessageHandler(testHandler);
  manager.removeMessageHandler(testHandler);
  
  console.log('PASS: WebSocketManager message handler registration');
}

/**
 * Test WebSocketManager state management.
 * 
 * Verifies that the getIsConnected method returns correct state.
 */
export function testWebSocketManagerStateManagement(): void {
  console.log('TEST: WebSocketManager state management');
  
  const manager = new WebSocketManager({
    websocketUrl: 'ws://localhost:8000/ws/voicelive',
  });
  
  const initialState = manager.getIsConnected();
  if (initialState !== false) {
    throw new Error('Initial state should be false');
  }
  
  console.log('PASS: WebSocketManager state management');
}

/**
 * Run all WebSocketManager tests.
 * 
 * Executes all test functions and reports results.
 */
export function runWebSocketManagerTests(): void {
  console.log('=== Running WebSocketManager Tests ===');
  
  try {
    testWebSocketManagerInitialization();
    testWebSocketManagerCustomConfig();
    testWebSocketManagerMessageHandlers();
    testWebSocketManagerStateManagement();
    console.log('=== All WebSocketManager Tests Passed ===');
  } catch (error) {
    console.error('=== WebSocketManager Tests Failed ===', error);
    throw error;
  }
}

// Export for manual execution
if (typeof window !== 'undefined') {
  (window as any).runWebSocketManagerTests = runWebSocketManagerTests;
}
