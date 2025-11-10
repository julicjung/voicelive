import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Button,
  Box,
  Stack,
} from '@mui/material';
import {
  Mic,
  Stop,
  FiberManualRecord,
} from '@mui/icons-material';

/**
 * Props for the VoiceAgentPanel component
 */
interface VoiceAgentPanelProps {
  isRecording: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
}

/**
 * Voice Agent Conversation Panel component
 * Provides controls to start and stop voice recording for claim intake
 */
const VoiceAgentPanel: React.FC<VoiceAgentPanelProps> = ({
  isRecording,
  onStartRecording,
  onStopRecording,
}) => {
  return (
    <Card sx={{ m: 2, backgroundColor: 'background.paper' }}>
      <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {/* Title */}
          <Typography variant="subtitle2" sx={{ color: 'text.primary', fontWeight: 600, minWidth: 'fit-content' }}>
            Voice Agent
          </Typography>
          
          {/* Recording Status Indicator */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              px: 1.5,
              py: 0.5,
              backgroundColor: isRecording ? '#ffebee' : '#f5f5f5',
              borderRadius: 1,
              transition: 'all 0.3s ease',
              border: '1px solid',
              borderColor: isRecording ? '#f44336' : 'divider',
              minWidth: 120,
            }}
          >
            {isRecording ? (
              <>
                <FiberManualRecord
                  sx={{
                    fontSize: 12,
                    color: '#f44336',
                    mr: 0.5,
                    animation: 'pulse 1.5s ease-in-out infinite',
                    '@keyframes pulse': {
                      '0%, 100%': { opacity: 1 },
                      '50%': { opacity: 0.5 },
                    },
                  }}
                />
                <Typography variant="caption" sx={{ color: '#f44336', fontWeight: 500 }}>
                  Recording
                </Typography>
              </>
            ) : (
              <Typography variant="caption" color="text.secondary">
                Ready
              </Typography>
            )}
          </Box>

          {/* Control Buttons */}
          <Stack direction="row" spacing={1} sx={{ ml: 'auto' }}>
            <Button
              variant="contained"
              color="primary"
              size="small"
              startIcon={<Mic sx={{ fontSize: 16 }} />}
              onClick={onStartRecording}
              disabled={isRecording}
              sx={{
                textTransform: 'none',
                fontWeight: 500,
                py: 0.5,
                px: 1.5,
              }}
            >
              Start
            </Button>
            
            <Button
              variant="contained"
              size="small"
              startIcon={<Stop sx={{ fontSize: 16 }} />}
              onClick={onStopRecording}
              disabled={!isRecording}
              sx={{
                textTransform: 'none',
                fontWeight: 500,
                py: 0.5,
                px: 1.5,
                backgroundColor: '#f44336',
                '&:hover': {
                  backgroundColor: '#d32f2f',
                },
                '&:disabled': {
                  backgroundColor: 'action.disabledBackground',
                },
              }}
            >
              Stop
            </Button>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
};

export default VoiceAgentPanel;
