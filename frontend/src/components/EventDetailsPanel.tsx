import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Chip,
  Divider,
  Paper,
  useTheme,
} from '@mui/material';
import {
  Info,
  AccessTime,
  Category,
  Description,
  Person,
  Code,
} from '@mui/icons-material';
import { TimelineEvent } from '../App';

/**
 * Props for the EventDetailsPanel component
 */
interface EventDetailsPanelProps {
  selectedEvent: TimelineEvent | null;
}

/**
 * Event Details Panel component
 * Displays detailed information about a selected event
 */
const EventDetailsPanel: React.FC<EventDetailsPanelProps> = ({ selectedEvent }) => {
  const theme = useTheme();

  /**
   * Format timestamp to readable format
   */
  const formatTime = (timestamp: Date) => {
    return timestamp.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  /**
   * Get color for event category
   */
  const getCategoryColor = (category: 'system' | 'agent') => {
    return category === 'system' ? 'primary' : 'secondary';
  };

  /**
   * Get actor from category
   */
  const getActor = (category: 'system' | 'agent') => {
    return category === 'system' ? 'System' : 'Agent';
  };

  return (
    <Box sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Card
        sx={{
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'background.paper',
        }}
      >
        <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', p: 2 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              mb: 1,
              pb: 1,
              borderBottom: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Info sx={{ color: 'primary.main', mr: 1, fontSize: 20 }} />
            <Typography variant="subtitle1" sx={{ color: 'primary.main', fontWeight: 600 }}>
              Event Details
            </Typography>
          </Box>

          {selectedEvent ? (
            <Box sx={{ flexGrow: 1, overflow: 'auto', pt: 1 }}>
              {/* Single-line Summary */}
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  mb: 3,
                  backgroundColor: 'action.hover',
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  <Chip
                    icon={<Category sx={{ fontSize: 16 }} />}
                    label={selectedEvent.type}
                    color={getCategoryColor(selectedEvent.category) as any}
                    size="small"
                    sx={{ fontWeight: 600, textTransform: 'uppercase' }}
                  />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <AccessTime sx={{ fontSize: 16, color: 'text.secondary' }} />
                    <Typography variant="body2" color="text.secondary">
                      {formatTime(selectedEvent.timestamp)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Person sx={{ fontSize: 16, color: 'text.secondary' }} />
                    <Typography variant="body2" color="text.secondary">
                      {getActor(selectedEvent.category)}
                    </Typography>
                  </Box>
                </Box>
              </Paper>

              {/* Event Message */}
              <Box sx={{ mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <Description sx={{ fontSize: 18, mr: 0.5, color: 'text.secondary' }} />
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    Message
                  </Typography>
                </Box>
                <Typography variant="body1" color="text.primary" sx={{ fontWeight: 500 }}>
                  {selectedEvent.message}
                </Typography>
              </Box>

              <Divider sx={{ my: 2 }} />

              {/* Event Details JSON Panel */}
              {selectedEvent.details && Object.keys(selectedEvent.details).length > 0 && (
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5 }}>
                    <Code sx={{ fontSize: 18, mr: 0.5, color: 'text.secondary' }} />
                    <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 600 }}>
                      Event Data (JSON)
                    </Typography>
                  </Box>
                  <Paper
                    elevation={0}
                    sx={{
                      backgroundColor: theme.palette.grey[50],
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1,
                      overflow: 'auto',
                      maxHeight: '500px',
                    }}
                  >
                    <Box
                      sx={{
                        p: 2,
                        fontFamily: 'monospace',
                      }}
                    >
                      <pre
                        style={{
                          margin: 0,
                          color: theme.palette.text.primary,
                          fontSize: theme.typography.body2.fontSize,
                          lineHeight: 1.6,
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                        }}
                      >
                        {JSON.stringify(selectedEvent.details, null, 2)}
                      </pre>
                    </Box>
                  </Paper>
                </Box>
              )}
            </Box>
          ) : (
            <Box
              sx={{
                flexGrow: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Info sx={{ fontSize: 64, mb: 2, opacity: 0.3, color: 'text.secondary' }} />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                No Event Selected
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Click on an event in the timeline to view its details
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default EventDetailsPanel;
