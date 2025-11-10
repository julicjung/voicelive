import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Button,
} from '@mui/material';
import {
  Code,
  ContentCopy,
  CheckCircle,
} from '@mui/icons-material';

/**
 * Props for the JsonOutputPanel component
 */
interface JsonOutputPanelProps {
  jsonOutput: Record<string, unknown> | null;
}

/**
 * Structured JSON Output Panel component
 * Displays the structured JSON generated at the end of the conversation
 */
const JsonOutputPanel: React.FC<JsonOutputPanelProps> = ({ jsonOutput }) => {
  const [copied, setCopied] = React.useState(false);

  /**
   * Handle copy to clipboard
   */
  const handleCopy = async () => {
    if (jsonOutput) {
      await navigator.clipboard.writeText(
        JSON.stringify(jsonOutput, null, 2)
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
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
        <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 2,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <Code sx={{ color: 'secondary.main', mr: 1 }} />
              <Typography variant="h6" sx={{ color: 'secondary.main' }}>
                Structured JSON Output
              </Typography>
            </Box>
            
            {jsonOutput && (
              <Button
                variant="outlined"
                size="small"
                startIcon={copied ? <CheckCircle /> : <ContentCopy />}
                onClick={handleCopy}
                color={copied ? 'success' : 'primary'}
              >
                {copied ? 'Copied!' : 'Copy'}
              </Button>
            )}
          </Box>

          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Structured data generated from the conversation
          </Typography>

          {jsonOutput ? (
            <Box
              sx={{
                flexGrow: 1,
                backgroundColor: '#0d0d0d',
                borderRadius: 1,
                p: 2,
                overflow: 'auto',
                border: '1px solid',
                borderColor: 'primary.main',
                fontFamily: 'monospace',
              }}
            >
              <pre
                style={{
                  margin: 0,
                  color: '#00ff9f',
                  fontSize: '14px',
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {JSON.stringify(jsonOutput, null, 2)}
              </pre>
            </Box>
          ) : (
            <Box
              sx={{
                flexGrow: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#0d0d0d',
                borderRadius: 1,
                border: '1px dashed',
                borderColor: 'divider',
              }}
            >
              <Code sx={{ fontSize: 64, mb: 2, opacity: 0.3, color: 'text.secondary' }} />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                No Output Yet
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Complete a recording to generate structured JSON
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default JsonOutputPanel;
