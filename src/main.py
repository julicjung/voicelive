"""
FastAPI application for claim intake with static file serving and WebSocket support.

This module provides:
- Static file serving for React application
- WebSocket endpoint for real-time communication
- REST API endpoints for claim intake operations
- VoiceLive API integration for voice-based claim intake
"""

import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path
from typing import List
from azure.ai.voicelive.models import (
    AzureStandardVoice,
)
import logging
import uuid
import os
import json
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

from .voicelive_handler import VoiceLiveHandler
from .fnol_tools import submit_fnol, SUBMIT_FNOL_SCHEMA, read_claim_status, READ_CLAIM_STATUS_SCHEMA

# Configure logging
logging.basicConfig(
    level=logging.INFO,  # Changed to DEBUG to see detailed audio forwarding logs
    format="{asctime} {levelname} {name} {message}",
    style="{",
)

logger = logging.getLogger(__name__)

# Initialize FastAPI application
app = FastAPI(
    title="Claim Intake API",
    description="API for claim intake operations with WebSocket support",
    version="0.1.0",
)

# WebSocket connection manager
class ConnectionManager:
    """Manages WebSocket connections for multiple clients."""

    def __init__(self):
        """Initialize the connection manager with an empty list of active connections."""
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        """
        Accept and register a new WebSocket connection.
        
        Args:
            websocket: The WebSocket connection to register
        """
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"ConnectionManager WebSocket client connected. Total connections: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        """
        Remove a WebSocket connection from active connections.
        
        Args:
            websocket: The WebSocket connection to remove
        """
        self.active_connections.remove(websocket)
        logger.info(f"ConnectionManager WebSocket client disconnected. Total connections: {len(self.active_connections)}")

    async def send_personal_message(self, message: str, websocket: WebSocket):
        """
        Send a message to a specific WebSocket client.
        
        Args:
            message: The message to send
            websocket: The target WebSocket connection
        """
        await websocket.send_text(message)

    async def broadcast(self, message: str):
        """
        Broadcast a message to all connected WebSocket clients.
        
        Args:
            message: The message to broadcast
        """
        for connection in self.active_connections:
            await connection.send_text(message)


manager = ConnectionManager()

# VoiceLive API handler initialization
# Environment variables for configuration
VOICELIVE_ENDPOINT = os.getenv(
    "VOICELIVE_ENDPOINT",
    "wss://<yourproject>.services.ai.azure.com/"  # Default to Azure AI Foundry VoiceLive API
)
VOICELIVE_API_KEY = os.getenv("VOICELIVE_API_KEY")
VOICELIVE_MODEL = os.getenv("VOICELIVE_MODEL", "gpt-realtime-mini")

voicelive_handler = VoiceLiveHandler(endpoint=VOICELIVE_ENDPOINT, api_key=VOICELIVE_API_KEY, model=VOICELIVE_MODEL)
logger.info(f"Initialized VoiceLive handler with endpoint: {VOICELIVE_ENDPOINT}")


# VoiceLive WebSocket endpoint
@app.websocket("/ws/voicelive")
async def voicelive_websocket_endpoint(websocket: WebSocket):
    """
    WebSocket endpoint for VoiceLive API integration.
    
    This endpoint proxies messages between the client and Azure VoiceLive API,
    handling all server events and supporting function registration.
    
    Args:
        websocket: The WebSocket connection
    """
    await websocket.accept()
    session_id = str(uuid.uuid4())
    logger.info(f"voicelive_websocket_endpoint New VoiceLive session created: {session_id}")
    
    try:
        # System instructions for FNOL (First Notice of Loss) collection
        instructions = (
            "You are a professional insurance claims assistant."
            "You deal with filing a First Notice of Loss (FNOL) or by providing information on existing claims.\n"
            "You have tools registered you can use to assist with these tasks.\n"
            "You **must** respond in the language the user has used in his latest message.\n"
            
            "REQUIRED INFORMATION TO COLLECT:\n"
            "1. Policy holder name and policy number\n"
            "2. Date, time, and location of the incident\n"
            "3. Brief description of what happened\n"
            "4. Type of loss (auto accident, property damage, theft, etc.)\n"
            "5. Vehicle or property details (optional)\n"
            
            "GENERAL GUIDELINES:\n"
            "- Be empathetic - the caller may be stressed or upset\n"
            "- Avoid filler phrases and be to the point\n"
            "- Ask one question at a time to avoid overwhelming them\n"
            "- Keep responses concise and focused on claim information\n"
            "- Confirm details by repeating back what you heard only once you collected all information\n"
            "- If they go off-topic, gently redirect back to handling claims or FNOL\n"
            "- Use the submit_fnol function when you have collected all required information. You *must* provide the user with the received claim reference number.\n"
            "- Use the read_claim_status function if they ask about an existing claim status. You *must* provide the user with the output of the function call.\n"
        )

        # Create a VoiceLive session with instructions and voice
        await voicelive_handler.create_session(
            session_id=session_id,
            instructions=instructions,
            voice=AzureStandardVoice(
                name="en-US-Ava:DragonHDLatestNeural"
            )
        )
        
        # Register sample functions for the session
        await _register_fnol_tools(session_id)
        
        # Start proxying messages
        await voicelive_handler.proxy_messages(websocket, session_id)
        
    except WebSocketDisconnect:
        logger.info(f"voicelive_websocket_endpoint Client disconnected from session {session_id}")
    except Exception as e:
        logger.error(f"voicelive_websocket_endpoint Error in VoiceLive session {session_id}: {e}")
        try:
            await websocket.close()
        except Exception:
            pass


async def _register_fnol_tools(session_id: str) -> None:
    """
    Register FNOL (First Notice of Loss) tools for a VoiceLive session.
    
    This function registers tools that allow the voice assistant to:
    - Collect and submit First Notice of Loss information from customers
    - Retrieve the status of existing claims
    
    Args:
        session_id: The session identifier
    """
    # Register the submit_fnol function
    voicelive_handler.register_function(
        session_id,
        "submit_fnol",
        submit_fnol,
        SUBMIT_FNOL_SCHEMA
    )
    
    # Register the read_claim_status function
    voicelive_handler.register_function(
        session_id,
        "read_claim_status",
        read_claim_status,
        READ_CLAIM_STATUS_SCHEMA
    )
    
    logger.info(f"Registered {len(voicelive_handler.list_registered_functions(session_id))} FNOL tools for session {session_id}")


async def _register_sample_functions(session_id: str) -> None:
    """
    Register sample functions for a VoiceLive session.
    
    This is a helper function that demonstrates function registration.
    Users should modify this to register their own functions.
    
    Args:
        session_id: The session identifier
    """
    # Sample function: Get claim status
    def get_claim_status(claim_id: str) -> dict:
        """
        Get the status of a claim.
        
        Args:
            claim_id: The claim identifier
            
        Returns:
            Claim status information
        """
        logger.info(f"get_claim_status Getting status for claim {claim_id}")
        return {
            "claim_id": claim_id,
            "status": "pending",
            "message": "Claim is being processed"
        }
    
    get_claim_status_schema = {
        "type": "function",
        "name": "get_claim_status",
        "description": "Get the status of an insurance claim",
        "parameters": {
            "type": "object",
            "properties": {
                "claim_id": {
                    "type": "string",
                    "description": "The unique identifier of the claim"
                }
            },
            "required": ["claim_id"]
        }
    }
    
    voicelive_handler.register_function(
        session_id,
        "get_claim_status",
        get_claim_status,
        get_claim_status_schema
    )
    
    # Sample async function: Submit claim
    async def submit_claim(claim_data: dict) -> dict:
        """
        Submit a new insurance claim.
        
        Args:
            claim_data: The claim information
            
        Returns:
            Submission result
        """
        logger.info("submit_claim Submitting new claim")
        # Simulate async processing
        import asyncio
        await asyncio.sleep(0.1)
        
        return {
            "success": True,
            "claim_id": f"CLM-{uuid.uuid4().hex[:8].upper()}",
            "message": "Claim submitted successfully"
        }
    
    submit_claim_schema = {
        "type": "function",
        "name": "submit_claim",
        "description": "Submit a new insurance claim",
        "parameters": {
            "type": "object",
            "properties": {
                "claim_data": {
                    "type": "object",
                    "description": "The claim information including policy number, incident details, etc."
                }
            },
            "required": ["claim_data"]
        }
    }
    
    voicelive_handler.register_function(
        session_id,
        "submit_claim",
        submit_claim,
        submit_claim_schema
    )
    
    logger.info(f"Registered {len(voicelive_handler.list_registered_functions(session_id))} functions for session {session_id}")


# Static file serving for React app
# Path resolves to: agent_claim_intake/static (one level up from src/)
static_dir = Path(__file__).parent.parent / "static"
static_dir.mkdir(exist_ok=True)

# Mount static files directory for assets
app.mount("/assets", StaticFiles(directory=str(static_dir / "assets")), name="assets")


@app.get("/audio-processor.worklet.js")
async def serve_worklet():
    """
    Serve the AudioWorklet processor file.
    
    This file is required for audio processing in the frontend and must be
    served separately from the index.html to allow proper loading by AudioContext.
    
    Returns:
        FileResponse: The audio-processor.worklet.js file
    """
    worklet_file = static_dir / "audio-processor.worklet.js"
    if worklet_file.exists():
        return FileResponse(
            worklet_file,
            media_type="application/javascript",
            headers={"Cache-Control": "public, max-age=31536000"}
        )
    else:
        return {"error": "AudioWorklet file not found. Please build the React app."}


@app.get("/")
async def serve_spa():
    """
    Serve the React application's index.html file.
    
    Returns:
        FileResponse: The index.html file
    """
    index_file = static_dir / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    else:
        return {"message": "React app not found. Please build and place your React app in the 'static' folder."}


@app.get("/{full_path:path}")
async def serve_spa_routes(full_path: str):
    """
    Catch-all route to serve the React app for client-side routing.
    
    This ensures that React Router (or similar) can handle all routes.
    
    Args:
        full_path: The requested path
        
    Returns:
        FileResponse: The index.html file for React to handle routing
    """
    # Don't intercept API or WebSocket routes
    if full_path.startswith("api/") or full_path.startswith("ws"):
        return {"error": "Not found"}
    
    index_file = static_dir / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    else:
        return {"message": "React app not found. Please build and place your React app in the 'static' folder."}


def main():
    """
    Main entry point for running the FastAPI application.
    
    Starts the uvicorn server with the configured settings.
    """
    logger.info("main Starting Claim Intake API server")
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )


if __name__ == "__main__":
    main()
