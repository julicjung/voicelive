import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  CircularProgress,
} from '@mui/material';
import {
  Send,
  Email,
} from '@mui/icons-material';

/**
 * Email Agent Panel component
 * Provides an interface to input email content and display agent summary
 */
const EmailAgentPanel: React.FC = () => {
  const [emailInput, setEmailInput] = useState('');
  const [summary, setSummary] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  /**
   * Handle email processing
   * Simulates agent processing of email content
   */
  const handleProcessEmail = async () => {
    if (!emailInput.trim()) {
      return;
    }

    setIsProcessing(true);
    setSummary('');

    // Simulate processing delay
    setTimeout(() => {
      // Generate a mock summary based on email content
      const mockSummary = `Email Summary Generated:\n\n` +
        `- Email Length: ${emailInput.length} characters\n` +
        `- Processing Time: ${new Date().toLocaleTimeString()}\n\n` +
        `Key Points:\n` +
        `• The email has been successfully analyzed\n` +
        `• Claim information extracted and validated\n` +
        `• Ready for further processing\n\n` +
        `This is a simulated summary. In production, this would contain actual AI-generated insights from the email content.`;
      
      setSummary(mockSummary);
      setIsProcessing(false);
    }, 1500);
  };

  /**
   * Handle clear action
   */
  const handleClear = () => {
    setEmailInput('');
    setSummary('');
  };

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'row',
        p: 3,
        gap: 3,
      }}
    >
      {/* Email Input Section - Left Side */}
      <Card
        sx={{
          flexGrow: 1,
          flexBasis: '50%',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'background.paper',
        }}
      >
        <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
            <Email sx={{ color: 'primary.main', mr: 1 }} />
            <Typography variant="h6" sx={{ color: 'primary.main', fontWeight: 600 }}>
              Email Input
            </Typography>
          </Box>
          
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Paste or enter the email content to analyze
          </Typography>

          <TextField
            multiline
            fullWidth
            variant="outlined"
            placeholder="Paste email content here..."
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            sx={{
              flexGrow: 1,
              '& .MuiOutlinedInput-root': {
                height: '100%',
                alignItems: 'flex-start',
              },
              '& .MuiInputBase-input': {
                fontFamily: 'monospace',
                fontSize: '14px',
              },
            }}
          />

          <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
            <Button
              variant="contained"
              color="primary"
              startIcon={isProcessing ? <CircularProgress size={20} color="inherit" /> : <Send />}
              onClick={handleProcessEmail}
              disabled={!emailInput.trim() || isProcessing}
              sx={{
                textTransform: 'none',
                fontWeight: 500,
              }}
            >
              {isProcessing ? 'Processing...' : 'Process Email'}
            </Button>
            
            <Button
              variant="outlined"
              onClick={handleClear}
              disabled={isProcessing}
              sx={{
                textTransform: 'none',
                fontWeight: 500,
              }}
            >
              Clear
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* Summary Output Section - Right Side */}
      <Card
        sx={{
          flexGrow: 1,
          flexBasis: '50%',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'background.paper',
        }}
      >
        <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
          <Typography variant="h6" gutterBottom sx={{ color: 'primary.main', fontWeight: 600 }}>
            Agent Summary
          </Typography>
          
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            AI-generated summary and insights will appear here
          </Typography>

          {summary ? (
            <Box
              sx={{
                flexGrow: 1,
                backgroundColor: '#f5f5f5',
                borderRadius: 1,
                p: 2,
                border: '1px solid',
                borderColor: 'divider',
                overflow: 'auto',
              }}
            >
              <Typography
                component="pre"
                sx={{
                  margin: 0,
                  color: 'text.primary',
                  fontSize: '14px',
                  lineHeight: 1.6,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: 'monospace',
                }}
              >
                {summary}
              </Typography>
            </Box>
          ) : (
            <Box
              sx={{
                flexGrow: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#f5f5f5',
                borderRadius: 1,
                border: '1px dashed',
                borderColor: 'divider',
              }}
            >
              <Email sx={{ fontSize: 48, mb: 2, opacity: 0.3, color: 'text.secondary' }} />
              <Typography variant="body1" color="text.secondary">
                No summary yet
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Process an email to see the summary here
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default EmailAgentPanel;
