import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  CssBaseline,
  ThemeProvider,
  createTheme,
  Typography,
  AppBar,
  Toolbar,
  Tabs,
  Tab,
} from '@mui/material';
import { Mic, Email } from '@mui/icons-material';

import VoiceAgentPanel from './components/VoiceAgentPanel';
import EventsTimelinePanel from './components/EventsTimelinePanel';
import EventDetailsPanel from './components/EventDetailsPanel';
import EmailAgentPanel from './components/EmailAgentPanel';
import { AudioRecorder, AudioPlayer, WebSocketManager, VoiceActivityDetector } from './services';

/**
 * Custom theme with warmer, friendly colors: Black, White, and Azure Blue
 */
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#0078D4', // Azure Blue
      light: '#50A0E8',
      dark: '#005A9E',
    },
    secondary: {
      main: '#424242', // Dark gray/coal
      light: '#6d6d6d',
      dark: '#1b1b1b',
    },
    background: {
      default: '#FFFFFF', // White
      paper: '#FFFFFF', // White
    },
    text: {
      primary: '#000000', // Black
      secondary: '#424242', // Dark gray
    },
    divider: '#424242', // Dark gray/coal
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundColor: '#FFFFFF',
          border: '1px solid #424242',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          boxShadow: 'none',
          borderBottom: '1px solid #424242',
        },
      },
    },
  },
});

/**
 * Event interface for timeline events
 */
export interface TimelineEvent {
  id: string;
  timestamp: Date;
  type: string;
  category: 'system' | 'agent';
  message: string;
  details?: Record<string, unknown>;
}

/**
 * Main application component with tabbed layout
 * Tab 1: VoiceAgent - Voice recording and events timeline with event selection
 * Tab 2: EMail Agent - Placeholder for future functionality
 * 
 * VOICE ACTIVITY DETECTION (VAD) DESIGN:
 * VAD is always active during conversations to enable natural interruption.
 * When the user starts speaking, any queued assistant audio playback is
 * immediately stopped, creating a responsive, interruptible conversation flow.
 * 
 * CRITICAL: The VAD uses echo-cancelled microphone input and RMS analysis
 * to ensure it is ONLY triggered by user speech, never by the assistant's
 * audio playback. This prevents the assistant from interrupting itself.
 */
const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<TimelineEvent | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  
  // Audio service references
  const webSocketManagerRef = useRef<WebSocketManager | null>(null);
  const audioRecorderRef = useRef<AudioRecorder | null>(null);
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const voiceActivityDetectorRef = useRef<VoiceActivityDetector | null>(null);

  /**
   * Initialize audio services on component mount
   */
  useEffect(() => {
    const websocketUrl = 'ws://localhost:8000/ws/voicelive';
    
    // Initialize shared WebSocket manager with unintentional disconnect handler
    webSocketManagerRef.current = new WebSocketManager({
      websocketUrl,
      onUnintentionalDisconnect: () => {
        // Handle unintentional disconnect - reset UI state
        console.error('[APP] ERROR: Unintentional disconnect - resetting UI');
        addEvent('error', 'Connection lost unexpectedly', 'system', {
          action: 'ui_reset_required',
          timestamp: new Date().toISOString()
        });
        
        // Reset recording state
        setIsRecording(false);
      }
    });
    
    // Initialize audio recorder with shared WebSocket
    audioRecorderRef.current = new AudioRecorder({
      targetSampleRate: 16000,
      chunkDurationMs: 20,
      webSocketManager: webSocketManagerRef.current,
    });

    // Initialize audio player with shared WebSocket
    audioPlayerRef.current = new AudioPlayer({
      sampleRate: 24000,
      webSocketManager: webSocketManagerRef.current,
      bufferSeconds: 0.5,
    });

    // Initialize voice activity detector for client-side interruption handling
    // Optimized for FAST and RELIABLE interruption response
    voiceActivityDetectorRef.current = new VoiceActivityDetector({
      energyThreshold: 0.07,     // Slightly more sensitive than 0.01
      speechFrames: 2,            // Require 2 frames for reliability (still fast at ~33ms)
      silenceFrames: 10,          // Keep higher to avoid false end-of-speech
    });

    // Register handler for timeline events from WebSocket
    const handleTimelineEvent = (message: Record<string, unknown>) => {
      const messageType = message.type as string;
      
      // Handle extension.function_call_started - Technical timeline only
      if (messageType === 'extension.function_call_started') {
        const functionName = message.function_name as string;
        const args = message.arguments as Record<string, unknown>;
        addEvent(
          'extension.function_call_started',
          `Function call started: ${functionName}`,
          'system',
          { 
            call_id: message.call_id,
            function_name: functionName,
            arguments: args,
            timestamp: message.timestamp
          }
        );
      }
      
      // Handle extension.function_call_completed - Both timelines (as 'agent_action' for business)
      if (messageType === 'extension.function_call_completed') {
        const functionName = message.function_name as string;
        const args = message.arguments as Record<string, unknown>;
        const result = message.result;
        
        // Add to technical timeline with full details
        addEvent(
          'extension.function_call_completed',
          `Function call completed: ${functionName}`,
          'system',
          { 
            call_id: message.call_id,
            function_name: functionName,
            arguments: args,
            result: result,
            timestamp: message.timestamp
          }
        );
        
        // Add to business timeline as "Agent Action"
        addEvent(
          'agent_action',
          `Agent Action: ${functionName}`,
          'agent',
          { 
            function_name: functionName,
            result: result
          }
        );
      }
      
      // Handle response.done - Business timeline only (agent response text)
      // The actual text may come in response.text.done or be aggregated in response.done
      if (messageType === 'response.done') {
        const responseData = message.response as Record<string, unknown>;
        // Extract text from response output items with proper type guards
        let responseText = 'Agent response completed';
        if (responseData && responseData.output && Array.isArray(responseData.output)) {
          const output = responseData.output as Array<Record<string, unknown>>;
          const textItems = output.filter(item => item && item.type === 'message');
          if (textItems.length > 0 && textItems[0] && Array.isArray(textItems[0].content)) {
            const content = textItems[0].content as Array<Record<string, unknown>>;
            const textContent = content.find(c => c && c.type === 'text');
            if (textContent && textContent.text) {
              responseText = `Agent: ${textContent.text as string}`;
            }
          }
        }
        
        addEvent(
          'agent_response',
          responseText,
          'agent',
          { response: responseData }
        );
      }
      
      // Handle response.text.done - Business timeline only (agent response text from text-only responses)
      if (messageType === 'response.text.done') {
        const text = message.text as string;
        addEvent(
          'agent_response',
          text ? `Agent: ${text}` : 'Agent response completed',
          'agent',
          { text: text, item_id: message.item_id }
        );
      }
      
      // Handle response.audio_transcript.done - Business timeline (transcript of audio response)
      if (messageType === 'response.audio_transcript.done') {
        const transcript = message.transcript as string;
        if (transcript) {
          addEvent(
            'agent_response',
            `Agent: ${transcript}`,
            'agent',
            { transcript: transcript, item_id: message.item_id }
          );
        }
      }
    };
    
    // Register message handler if WebSocketManager is available
    if (webSocketManagerRef.current) {
      webSocketManagerRef.current.addMessageHandler(handleTimelineEvent);
    }

    // Cleanup on unmount
    return () => {
      audioRecorderRef.current?.stopRecording().catch(console.error);
      audioPlayerRef.current?.stop().catch(console.error);
      voiceActivityDetectorRef.current?.stop().catch(console.error);
      // Only remove handler if WebSocketManager exists
      if (webSocketManagerRef.current) {
        webSocketManagerRef.current.removeMessageHandler(handleTimelineEvent);
      }
      webSocketManagerRef.current?.disconnect();
    };
  }, []);

  /**
   * Add a new event to the timeline
   */
  const addEvent = (type: string, message: string, category: 'system' | 'agent' = 'system', details?: Record<string, unknown>) => {
    const newEvent: TimelineEvent = {
      id: `event-${Date.now()}`,
      timestamp: new Date(),
      type,
      category,
      message,
      details,
    };
    setEvents((prev) => [...prev, newEvent]);
  };

  /**
   * Handle start recording
   */
  const handleStartRecording = async () => {
    try {
      setIsRecording(true);
      addEvent('recording', 'Recording started', 'system', { action: 'start' });
      
      // Connect shared WebSocket
      await webSocketManagerRef.current?.connect();
      addEvent('websocket', 'WebSocket connected', 'system', { url: 'ws://localhost:8000/ws/voicelive' });
      
      // Start audio recorder
      await audioRecorderRef.current?.startRecording();
      
      // Start audio player for receiving assistant responses
      await audioPlayerRef.current?.start();
      
      // Start voice activity detector for client-side interruption handling
      // VAD stays active throughout the entire conversation to enable user interruptions
      await voiceActivityDetectorRef.current?.start();
      
      // Set up VAD callback to ALWAYS stop audio playback when user speaks
      // This enables natural conversation interruption
      const handleSpeechDetection = (isSpeaking: boolean) => {
        if (isSpeaking) {
          // User started speaking - immediately stop any queued audio playback
          // This allows the user to interrupt the assistant at any time
          console.log('[APP] INFO: User interruption detected, stopping playback');
          audioPlayerRef.current?.stopPlayback();
          addEvent('vad', 'User interruption detected', 'system', { 
            isSpeaking: true,
            timestamp: new Date().toISOString()
          });
        } else {
          addEvent('vad', 'User stopped speaking', 'system', {
            isSpeaking: false,
            timestamp: new Date().toISOString()
          });
        }
      };
      
      voiceActivityDetectorRef.current?.onSpeechDetected(handleSpeechDetection);
      
      addEvent('recording', 'Audio services initialized', 'system', { 
        recorder: 'active', 
        player: 'active', 
        vad: 'active - interruption enabled' 
      });
    } catch (error) {
      console.error('[APP] ERROR: Failed to start recording:', error);
      addEvent('error', `Failed to start recording: ${error instanceof Error ? error.message : 'Unknown error'}`, 'system');
      setIsRecording(false);
    }
  };

  /**
   * Handle stop recording
   */
  const handleStopRecording = async () => {
    try {
      setIsRecording(false);
      addEvent('recording', 'Recording stopped', 'system', { action: 'stop' });
      
      // Stop voice activity detector
      await voiceActivityDetectorRef.current?.stop();
      
      // Stop audio recorder
      await audioRecorderRef.current?.stopRecording();
      
      // Stop audio player
      await audioPlayerRef.current?.stop();
      
      // Disconnect shared WebSocket
      webSocketManagerRef.current?.disconnect();
      addEvent('websocket', 'WebSocket disconnected', 'system');
    } catch (error) {
      console.error('[APP] ERROR: Failed to stop recording:', error);
      addEvent('error', `Failed to stop recording: ${error instanceof Error ? error.message : 'Unknown error'}`, 'system');
    }
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh', backgroundColor: 'background.default' }}>
        {/* Top App Bar */}
        <AppBar position="static" sx={{ backgroundColor: 'primary.main' }}>
          <Toolbar>
            <Mic sx={{ mr: 2 }} />
            <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
              Agent Claim Intake
            </Typography>
          </Toolbar>
        </AppBar>

        {/* Tabs Navigation */}
        <Box sx={{ borderBottom: 1, borderColor: 'divider', backgroundColor: 'background.paper' }}>
          <Tabs
            value={activeTab}
            onChange={(_, newValue) => setActiveTab(newValue)}
            aria-label="agent tabs"
            sx={{
              '& .MuiTab-root': {
                textTransform: 'none',
                fontWeight: 500,
              },
            }}
          >
            <Tab icon={<Mic />} iconPosition="start" label="Voice Agent" />
            <Tab icon={<Email />} iconPosition="start" label="EMail Agent" />
          </Tabs>
        </Box>

        {/* Tab Content */}
        <Box sx={{ flexGrow: 1, overflow: 'hidden' }}>
          {activeTab === 0 && (
            <Box sx={{ display: 'flex', height: '100%' }}>
              {/* Left Sidebar */}
              <Box
                sx={{
                  width: 400,
                  display: 'flex',
                  flexDirection: 'column',
                  borderRight: '1px solid',
                  borderColor: 'divider',
                  backgroundColor: 'background.paper',
                  overflow: 'hidden',
                }}
              >
                {/* Voice Agent Panel */}
                <Box sx={{ flexShrink: 0 }}>
                  <VoiceAgentPanel
                    isRecording={isRecording}
                    onStartRecording={handleStartRecording}
                    onStopRecording={handleStopRecording}
                  />
                </Box>

                {/* Events Timeline Panel */}
                <Box sx={{ flexGrow: 1, overflow: 'hidden' }}>
                  <EventsTimelinePanel 
                    events={events}
                    selectedEvent={selectedEvent}
                    onSelectEvent={setSelectedEvent}
                  />
                </Box>
              </Box>

              {/* Main Content Area - Event Details */}
              <Box
                sx={{
                  flexGrow: 1,
                  overflow: 'auto',
                  backgroundColor: 'background.default',
                }}
              >
                <EventDetailsPanel selectedEvent={selectedEvent} />
              </Box>
            </Box>
          )}
          
          {activeTab === 1 && (
            <Box
              sx={{
                height: '100%',
                backgroundColor: 'background.default',
                overflow: 'auto',
              }}
            >
              <EmailAgentPanel />
            </Box>
          )}
        </Box>
      </Box>
    </ThemeProvider>
  );
};

export default App;
