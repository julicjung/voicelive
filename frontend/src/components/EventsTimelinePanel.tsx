import React, { useState } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  List,
  ListItemText,
  Chip,
  Divider,
  ListItemButton,
  ToggleButtonGroup,
  ToggleButton,
  FormControlLabel,
  Checkbox,
} from '@mui/material';
import {
  Timeline,
  AccessTime,
  Computer,
  SmartToy,
  Business,
  DeveloperMode,
} from '@mui/icons-material';
import { TimelineEvent } from '../App';

/**
 * Props for the EventsTimelinePanel component
 */
interface EventsTimelinePanelProps {
  events: TimelineEvent[];
  selectedEvent: TimelineEvent | null;
  onSelectEvent: (event: TimelineEvent) => void;
}

/**
 * View mode type
 */
type ViewMode = 'business' | 'technical';

/**
 * Events Timeline Panel component
 * Displays real-time events from the voice conversation in a timeline format
 * Supports Business and Technical view modes with latest event at the top
 */
const EventsTimelinePanel: React.FC<EventsTimelinePanelProps> = ({ events, selectedEvent, onSelectEvent }) => {
  const [viewMode, setViewMode] = useState<ViewMode>('business');
  const [showVadEvents, setShowVadEvents] = useState<boolean>(false);

  /**
   * Get icon for event category
   */
  const getCategoryIcon = (category: 'system' | 'agent') => {
    return category === 'system' ? <Computer sx={{ fontSize: 16 }} /> : <SmartToy sx={{ fontSize: 16 }} />;
  };

  /**
   * Format timestamp to readable format
   */
  const formatTime = (timestamp: Date) => {
    return timestamp.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  /**
   * Get color for event type
   * Agent actions (function calls) get greenish color in business view
   */
  const getEventColor = (event: TimelineEvent) => {
    // Agent action events get greenish color
    if (event.type === 'agent_action') {
      return 'success'; // Green color
    }
    return event.category === 'system' ? 'primary' : 'secondary';
  };

  /**
   * Get label for event category
   * Agent actions display as "AGENT ACTION" instead of category
   */
  const getCategoryLabel = (event: TimelineEvent) => {
    if (event.type === 'agent_action') {
      return 'AGENT ACTION';
    }
    return event.category;
  };

  /**
   * Filter events based on view mode
   * Business View: recording, output, agent_action (function call results)
   * Technical View: All system events, errors, service initialization, detailed function calls, agent responses
   */
  const filterEventsByView = (events: TimelineEvent[]): TimelineEvent[] => {
    if (viewMode === 'business') {
      // Business view: Show user-relevant events, excluding VAD, response.delta, and agent_response
      return events.filter(event => {
        return (
          event.type === 'recording' || // Agent listening/stopped
          event.type === 'output' ||    // Agent response (legacy/mock)
          event.type === 'agent_action' // Function call results (from extension.function_call_completed)
        );
      });
    } else {
      // Technical view: Show all system events, errors, initialization, function call details, and agent responses
      const filteredEvents = events.filter(event => {
        // First check: Exclude VAD events if checkbox is not checked (VAD events are system events)
        if (!showVadEvents && event.type === 'vad') {
          return false;
        }
        // Include all remaining system events and specific technical event types
        return (
          event.category === 'system' || // System events (including VAD if enabled above)
          event.type === 'error' ||       // Error events
          event.type === 'websocket' ||   // Service initialization
          event.type === 'extension.function_call_started' || // Function call started with arguments
          event.type === 'extension.function_call_completed' || // Function call completed with arguments and result
          event.type === 'agent_response' // Agent response text (moved to technical timeline)
        );
      });
      return filteredEvents;
    }
  };

  /**
   * Get filtered and reversed events (latest first)
   */
  const displayedEvents = filterEventsByView(events).slice().reverse();

  return (
    <Card
      sx={{
        m: 2,
        mb: 1,
        height: 'calc(100% - 24px)',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'background.paper',
      }}
    >
      <CardContent sx={{ flexGrow: 1, overflow: 'auto', pb: 1, pt: 1.5, px: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5 }}>
          <Timeline sx={{ color: 'secondary.main', mr: 1, fontSize: 20 }} />
          <Typography variant="subtitle2" sx={{ color: 'secondary.main', fontWeight: 600 }}>
            Events Timeline
          </Typography>
        </Box>

        {/* View Mode Toggle */}
        <Box sx={{ mb: 1.5, display: 'flex', justifyContent: 'center' }}>
          <ToggleButtonGroup
            value={viewMode}
            exclusive
            onChange={(_, newMode) => {
              if (newMode !== null) {
                setViewMode(newMode);
              }
            }}
            size="small"
            sx={{
              '& .MuiToggleButton-root': {
                textTransform: 'none',
                fontSize: '0.7rem',
                px: 1,
                py: 0.25,
              },
            }}
          >
            <ToggleButton value="business" aria-label="business view">
              <Business sx={{ fontSize: 14, mr: 0.5 }} />
              Business
            </ToggleButton>
            <ToggleButton value="technical" aria-label="technical view">
              <DeveloperMode sx={{ fontSize: 14, mr: 0.5 }} />
              Technical
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>

        {/* VAD Events Checkbox - Only shown in Technical view */}
        {viewMode === 'technical' && (
          <Box sx={{ mb: 1, display: 'flex', justifyContent: 'center' }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={showVadEvents}
                  onChange={(e) => setShowVadEvents(e.target.checked)}
                  size="small"
                />
              }
              label={
                <Typography variant="caption" sx={{ fontSize: '0.7rem' }}>
                  Include VAD Events
                </Typography>
              }
            />
          </Box>
        )}

        <Typography variant="caption" color="text.secondary" sx={{ mb: 1.5, display: 'block', textAlign: 'center' }}>
          {viewMode === 'business' 
            ? 'User-relevant events' 
            : 'System & technical events'}
        </Typography>

        {displayedEvents.length === 0 ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              py: 3,
              color: 'text.secondary',
            }}
          >
            <AccessTime sx={{ fontSize: 40, mb: 1.5, opacity: 0.5 }} />
            <Typography variant="caption">No events yet</Typography>
            <Typography variant="caption" sx={{ fontSize: '0.7rem' }}>
              Start recording to see events
            </Typography>
          </Box>
        ) : (
          <List sx={{ pt: 0, pb: 0 }}>
            {displayedEvents.map((event, index) => (
              <React.Fragment key={event.id}>
                <ListItemButton
                  onClick={() => onSelectEvent(event)}
                  selected={selectedEvent?.id === event.id}
                  sx={{
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    borderRadius: 0.5,
                    mb: 0.5,
                    py: 0.75,
                    px: 1,
                    border: '1px solid',
                    borderColor: selectedEvent?.id === event.id ? 'primary.main' : 'divider',
                    backgroundColor: selectedEvent?.id === event.id ? 'action.selected' : 'background.paper',
                    '&:hover': {
                      backgroundColor: 'action.hover',
                    },
                  }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      width: '100%',
                      mb: 0.5,
                    }}
                  >
                    <Chip
                      icon={getCategoryIcon(event.category)}
                      label={getCategoryLabel(event)}
                      size="small"
                      color={getEventColor(event) as any}
                      sx={{ 
                        mr: 0.75, 
                        fontWeight: 500, 
                        textTransform: 'uppercase',
                        height: 20,
                        '& .MuiChip-label': {
                          fontSize: '0.65rem',
                          px: 0.75,
                        },
                        '& .MuiChip-icon': {
                          fontSize: 12,
                          ml: 0.5,
                        },
                      }}
                    />
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                      {formatTime(event.timestamp)}
                    </Typography>
                  </Box>
                  <ListItemText
                    primary={event.message}
                    primaryTypographyProps={{
                      variant: 'caption',
                      color: 'text.primary',
                      fontWeight: selectedEvent?.id === event.id ? 600 : 400,
                      sx: { fontSize: '0.75rem', lineHeight: 1.3 },
                    }}
                  />
                </ListItemButton>
                {index < displayedEvents.length - 1 && <Divider sx={{ my: 0 }} />}
              </React.Fragment>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
};

export default EventsTimelinePanel;
