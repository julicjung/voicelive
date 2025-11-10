/**
 * WebSocket manager service for unified bi-directional communication.
 * 
 * This service handles:
 * - Single WebSocket connection shared between AudioRecorder and AudioPlayer
 * - Sending JSON messages with base64-encoded audio data
 * - Receiving JSON messages with base64-encoded audio data
 * - Event-based architecture for message routing
 */

/**
 * Configuration options for the WebSocket manager.
 */
export interface WebSocketManagerConfig {
  /**
   * WebSocket URL for the connection
   */
  websocketUrl: string;
  
  /**
   * Callback for unintentional disconnection
   */
  onUnintentionalDisconnect?: () => void;
}

/**
 * Message handler callback type for incoming WebSocket messages.
 * 
 * @param message - The parsed JSON message from the server
 */
export type MessageHandler = (message: Record<string, unknown>) => void;

/**
 * WebSocketManager class for managing a shared WebSocket connection.
 * 
 * Features:
 * - Single WebSocket connection for both sending and receiving
 * - JSON-based message protocol
 * - Event-based message handling
 * - No automatic reconnection (stateful backend)
 * - UI notification on unintentional disconnects
 */
export class WebSocketManager {
  private websocket: WebSocket | null = null;
  private config: WebSocketManagerConfig;
  private messageHandlers: Set<MessageHandler> = new Set();
  private isConnected = false;
  private intentionalDisconnect = false; // Track if disconnect was intentional

  /**
   * Creates a new WebSocketManager instance.
   * 
   * @param config - Configuration options for the manager
   */
  constructor(config: WebSocketManagerConfig) {
    this.config = {
      ...config,
    };
    
    this.log('INFO', `Initialized (url: ${this.config.websocketUrl})`);
  }

  /**
   * Connects to the WebSocket server.
   * 
   * Establishes the WebSocket connection and sets up message handlers.
   * 
   * @returns Promise that resolves when connection is established
   * @throws Error if connection fails after all retry attempts
   */
  async connect(): Promise<void> {
    if (this.isConnected && this.websocket?.readyState === WebSocket.OPEN) {
      this.log('WARN', 'Already connected');
      return;
    }

    return new Promise((resolve, reject) => {
      this.log('INFO', 'Connecting...');
      
      // Reset intentional disconnect flag when connecting
      this.intentionalDisconnect = false;
      
      this.websocket = new WebSocket(this.config.websocketUrl);

      this.websocket.onopen = () => {
        this.isConnected = true;
        this.log('INFO', 'Connected');
        resolve();
      };

      this.websocket.onmessage = (event) => {
        this.handleMessage(event);
      };

      this.websocket.onerror = (error) => {
        this.log('ERROR', 'Connection error', error);
        if (!this.isConnected) {
          reject(new Error('WebSocket connection failed'));
        }
      };

      this.websocket.onclose = () => {
        const wasConnected = this.isConnected;
        this.isConnected = false;
        this.log('INFO', 'Connection closed');
        
        // If disconnect was NOT intentional and we were connected, notify UI
        if (!this.intentionalDisconnect && wasConnected) {
          this.log('ERROR', 'Unintentional disconnect detected');
          if (this.config.onUnintentionalDisconnect) {
            this.config.onUnintentionalDisconnect();
          }
        }
      };

      // Set timeout for connection
      setTimeout(() => {
        if (this.websocket?.readyState !== WebSocket.OPEN) {
          reject(new Error('WebSocket connection timeout'));
        }
      }, 5000);
    });
  }

  /**
   * Disconnects from the WebSocket server.
   * 
   * Closes the WebSocket connection and cleans up resources.
   * Prevents automatic reconnection attempts.
   */
  disconnect(): void {
    // Mark as intentional disconnect to prevent reconnection
    this.intentionalDisconnect = true;
    
    if (this.websocket) {
      this.websocket.close();
      this.websocket = null;
    }
    this.isConnected = false;
    this.log('INFO', 'Disconnected');
  }

  /**
   * Checks if the WebSocket is currently connected.
   * 
   * @returns true if connected, false otherwise
   */
  getIsConnected(): boolean {
    return this.isConnected && this.websocket?.readyState === WebSocket.OPEN;
  }

  /**
   * Sends a JSON message over the WebSocket.
   * 
   * @param message - The message object to send
   * @throws Error if WebSocket is not connected
   */
  sendMessage(message: Record<string, unknown>): void {
    if (!this.websocket || this.websocket.readyState !== WebSocket.OPEN) {
      this.log('WARN', 'Not ready, message not sent');
      throw new Error('WebSocket not connected');
    }

    const messageStr = JSON.stringify(message);
    this.websocket.send(messageStr);
  }

  /**
   * Registers a message handler for incoming messages.
   * 
   * @param handler - The callback function to handle messages
   */
  addMessageHandler(handler: MessageHandler): void {
    this.messageHandlers.add(handler);
  }

  /**
   * Removes a previously registered message handler.
   * 
   * @param handler - The callback function to remove
   */
  removeMessageHandler(handler: MessageHandler): void {
    this.messageHandlers.delete(handler);
  }

  /**
   * Handles incoming WebSocket messages.
   * 
   * Parses JSON messages and notifies all registered handlers.
   * 
   * @param event - The WebSocket message event
   */
  private handleMessage(event: MessageEvent): void {
    try {
      // Parse JSON message
      const message = JSON.parse(event.data);
      
      // Notify all handlers
      this.messageHandlers.forEach((handler) => {
        try {
          handler(message);
        } catch (error) {
          this.log('ERROR', 'Error in message handler', error);
        }
      });
    } catch (error) {
      this.log('ERROR', 'Failed to parse message', error);
    }
  }

  /**
   * Logs a message with consistent format: [WEBSOCKET] Level: Message
   * 
   * @param level - Log level (INFO, WARN, ERROR)
   * @param message - Log message
   * @param data - Optional additional data to log
   */
  private log(level: string, message: string, data?: unknown): void {
    const logMessage = `[WEBSOCKET] ${level}: ${message}`;
    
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
