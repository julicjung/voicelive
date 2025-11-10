# VoiceLive - Voice-Based Insurance Claim Intake

A full-stack application for voice-based insurance claim intake using Azure AI VoiceLive (Real-Time API). Features a React/TypeScript frontend with real-time voice interaction and a FastAPI backend that proxies WebSocket connections to Azure VoiceLive API.

## Features

- **Real-Time Voice Interaction**: Speak naturally to file insurance claims (FNOL - First Notice of Loss)
- **Azure VoiceLive Integration**: Powered by Azure AI Foundry Real-Time API with streaming audio
- **Voice Activity Detection (VAD)**: Client-side interruption detection for natural conversations
- **Function Calling**: Backend automatically executes claim submission and status lookup functions
- **React/TypeScript Frontend**: Modern UI with real-time event timeline and audio visualization
- **FastAPI Backend**: WebSocket proxy with session management and function registration
- **Production-Ready**: Structured logging, error handling, and session isolation

## Project Structure

```
voicelive/
├── pyproject.toml              # Python dependencies (FastAPI, Azure SDK)
├── run.py                      # Simple entry point script
├── .env.example                # Example environment variables
├── .gitignore                  # Git ignore rules (includes .env)
├── ARCHITECTURE.md             # Detailed system architecture documentation
├── README.md                   # This file
├── frontend/                   # React/TypeScript application
│   ├── src/
│   │   ├── App.tsx             # Main app with tabbed interface
│   │   ├── components/         # UI components (Voice panel, timeline, etc.)
│   │   ├── services/           # Audio services (recorder, player, VAD, WebSocket)
│   │   └── __tests__/          # Frontend tests
│   ├── public/
│   │   └── audio-processor.worklet.js  # AudioWorklet for audio processing
│   ├── package.json
│   ├── vite.config.ts          # Vite build configuration
│   └── tsconfig.json
├── src/                        # Python backend source code
│   ├── __init__.py
│   ├── main.py                 # FastAPI app with WebSocket endpoints
│   ├── voicelive_handler.py    # VoiceLive API integration (session & event handling)
│   └── fnol_tools.py           # FNOL functions (submit_fnol, read_claim_status)
└── static/                     # Build output directory for React app
```

## Installation

This project uses `uv` for Python dependency management and `npm` for frontend dependencies.

### Backend Setup

Install Python dependencies with:

```bash
uv sync
```

### Frontend Setup

Install Node.js dependencies:

```bash
cd frontend
npm install
```

## Configuration

### Environment Variables

Create a `.env` file in the root directory (copy from `.env.example`):

```bash
# Azure AI Foundry VoiceLive API endpoint
VOICELIVE_ENDPOINT=wss://your-project.services.ai.azure.com/

# API key for authentication (required for production)
VOICELIVE_API_KEY=your-api-key-here

# Model (optional, defaults to gpt-realtime)
VOICELIVE_MODEL=gpt-realtime
```

**⚠️ Security Note:** The `.env` file contains secrets and is automatically excluded by `.gitignore`. Never commit this file to version control.

## Running the Application

### Development Mode

#### Option 1: Quick Start (Recommended)

Build the frontend and run the backend in one command:

```bash
# Build frontend first
cd frontend
npm run build
cd ..

# Run backend (serves the built React app)
uv run run.py
```

The application will be available at: **http://localhost:8000**

#### Option 2: Development with Hot Reload

Run frontend and backend separately for development:

**Terminal 1 - Backend:**
```bash
uv run run.py
```

**Terminal 2 - Frontend (with Vite dev server):**
```bash
cd frontend
npm run dev
```

Frontend dev server: **http://localhost:5173** (proxies API calls to backend)

### Production Mode

```bash
# Build frontend
cd frontend
npm run build
cd ..

# Run backend with multiple workers
uv run uvicorn src.main:app --host 0.0.0.0 --port 8000 --workers 4
```

### Application URLs

- **Web App**: http://localhost:8000
- **VoiceLive WebSocket**: ws://localhost:8000/ws/voicelive
- **API Docs**: http://localhost:8000/docs (FastAPI auto-generated)

## Using the Application

### Filing a Claim (FNOL)

1. **Open the app** at http://localhost:8000
2. **Click "Start Recording"** in the Voice Agent tab
3. **Speak your claim information**:
   - Policy number and policy holder name
   - Date, time, and location of the incident
   - Description of what happened
   - Type of loss (auto, property, etc.)
4. **The assistant will**:
   - Ask follow-up questions to collect complete information
   - Confirm details by repeating them back
   - Submit the claim when all information is collected
   - Provide you with a claim reference number

### Checking Claim Status

Simply ask: *"What's the status of claim CLM-2025-10-30-12345?"*

The assistant will look up and provide the current status.

### Voice Interaction Features

- **Natural Interruption**: Speak at any time to interrupt the assistant
- **Echo Cancellation**: The system uses echo-cancelled audio to prevent feedback
- **Voice Activity Detection**: Automatic detection of when you start/stop speaking
- **Streaming Audio**: Real-time audio responses with low latency

### Event Timeline

The left sidebar shows:
- **System Events**: WebSocket connections, recording status, VAD triggers
- **Agent Events**: Function calls, responses, and actions taken

Click any event to see detailed information in the right panel.

## Architecture Overview

For detailed system architecture, see [ARCHITECTURE.md](./ARCHITECTURE.md).

### High-Level Flow

```
Browser (React/TypeScript)
    ↓ WebSocket
FastAPI Backend (Python)
    ↓ WebSocket Proxy
Azure VoiceLive API (Real-Time API)
```

### Key Components

**Frontend (`frontend/src/`):**
- `App.tsx` - Main UI with tabbed interface
- `services/AudioRecorder.ts` - Captures and sends PCM16 audio
- `services/AudioPlayer.ts` - Plays PCM16 audio responses
- `services/VoiceActivityDetector.ts` - Client-side VAD for interruption
- `services/WebSocketManager.ts` - Shared WebSocket connection

**Backend (`src/`):**
- `main.py` - FastAPI app with `/ws/voicelive` endpoint
- `voicelive_handler.py` - Session management and event routing
- `fnol_tools.py` - FNOL functions (submit_fnol, read_claim_status)

### Function Calling

The backend automatically registers FNOL functions with each VoiceLive session:

**`submit_fnol`** - Collects and submits First Notice of Loss
- Required: policy details, loss details (date, location, description)
- Optional: vehicle/property details, third-party involvement
- Returns: claim reference number

**`read_claim_status`** - Retrieves claim status by claim number
- Required: claim_number
- Returns: current status description

Functions are defined in `src/fnol_tools.py` and registered in `src/main.py`.

## Development

### Frontend Development

The frontend uses:
- **React 18** with TypeScript
- **Material-UI (MUI)** for components
- **Vite** for build tooling
- **Web Audio API** for audio processing
- **AudioWorklet** for low-latency audio capture

Key files:
- `frontend/src/services/` - Audio service layer
- `frontend/public/audio-processor.worklet.js` - AudioWorklet processor
- `frontend/vite.config.ts` - Build configuration (outputs to `../static`)

### Backend Development

The backend uses:
- **FastAPI** for HTTP/WebSocket server
- **Azure AI VoiceLive SDK** for Real-Time API integration
- **Async/await** throughout for concurrent connections

To add new functions:

1. Define the function in `src/fnol_tools.py`:
```python
async def my_function(param: str) -> dict:
    """Function description."""
    # Implementation
    return {"result": "success"}
```

2. Create the function schema:
```python
MY_FUNCTION_SCHEMA = {
    "type": "function",
    "name": "my_function",
    "description": "What the function does",
    "parameters": {
        "type": "object",
        "properties": {
            "param": {"type": "string", "description": "Parameter description"}
        },
        "required": ["param"]
    }
}
```

3. Register in `src/main.py`:
```python
voicelive_handler.register_function(
    session_id,
    "my_function",
    my_function,
    MY_FUNCTION_SCHEMA
)
```

### Testing

**Frontend tests:**
```bash
cd frontend
npm test
```

**Backend tests:**
```bash
uv run pytest
```

## Logging

The application uses structured logging throughout:

```
{timestamp} {log level} {class name} {message}
```

**Frontend logs** (browser console):
- `[APP]` - Main application events
- `[AudioRecorder]` - Audio capture events
- `[AudioPlayer]` - Audio playback events
- `[VAD]` - Voice activity detection
- `[WebSocketManager]` - WebSocket connection status

**Backend logs** (console):
- `VoiceLiveHandler` - Session and event handling
- `main` - FastAPI endpoints and WebSocket connections

Log levels: DEBUG, INFO, WARNING, ERROR

## Troubleshooting

### Port Already in Use

Change the port in `run.py`:
```python
uvicorn.run("src.main:app", host="0.0.0.0", port=8001, ...)
```

### WebSocket Connection Failed

1. Check that the backend is running
2. Verify the WebSocket URL in `frontend/src/App.tsx` (line 109)
3. Check browser console for detailed error messages

### No Audio Input/Output

1. **Check microphone permissions** in your browser
2. **Verify AudioWorklet file** is served at http://localhost:8000/audio-processor.worklet.js
3. **Check browser compatibility** (Chrome/Edge recommended)
4. **Review browser console** for Web Audio API errors

### Frontend Not Loading

1. **Build the frontend**: `cd frontend && npm run build`
2. **Verify build output**: Check `static/` directory exists with `index.html`
3. **Check for build errors**: Look for TypeScript or Vite errors

### Function Calls Not Working

1. **Check function registration** in backend logs
2. **Verify function schema** matches the function signature
3. **Check Azure VoiceLive API** response for function call events
4. **Review `extension.function_call_*` events** in the timeline

### Azure API Connection Issues

1. **Verify endpoint URL** in `.env` file (should start with `wss://`)
2. **Check API key** is valid and not expired
3. **Review Azure AI Foundry** project settings and deployment status
4. **Check network connectivity** and firewall rules

## Technology Stack

**Frontend:**
- React 18 + TypeScript
- Material-UI (MUI)
- Vite (build tool)
- Web Audio API + AudioWorklet

**Backend:**
- Python 3.12+
- FastAPI
- Azure AI VoiceLive SDK
- Uvicorn (ASGI server)

**Deployment:**
- Static frontend (served by FastAPI)
- WebSocket proxy architecture
- Azure AI Foundry (VoiceLive API)

## Roadmap

- [ ] Add user authentication (JWT/OAuth2)
- [ ] Persist claims to database (PostgreSQL/CosmosDB)
- [ ] Add claim status tracking dashboard
- [ ] Multi-language support
- [ ] Voice biometric verification
- [ ] Document upload support
- [ ] Email notifications
- [ ] Docker containerization
- [ ] Azure deployment templates

## Contributing

This is a demonstration project for Azure AI VoiceLive integration. For production use, consider:

1. **Security**: Add authentication, rate limiting, input validation
2. **Persistence**: Integrate with a real claims management system
3. **Monitoring**: Add application insights and telemetry
4. **Compliance**: Ensure GDPR/data privacy compliance
5. **Testing**: Expand test coverage for production scenarios

## License

This project is provided as-is for demonstration purposes.

## Acknowledgments

Built with [Azure AI VoiceLive](https://aka.ms/voicelive) and [FastAPI](https://fastapi.tiangolo.com/).
