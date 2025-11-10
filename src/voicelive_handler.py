"""
VoiceLive API integration module using Azure AI VoiceLive SDK.

This module provides functionality to manage VoiceLive connections and handle
server events using the official Azure AI VoiceLive Python SDK.
"""

import asyncio
import json
import logging
import time
from typing import Dict, Any, Callable, Optional, List, Union
from dataclasses import dataclass, field

from azure.core.credentials import AzureKeyCredential
from azure.identity.aio import DefaultAzureCredential
from azure.ai.voicelive.aio import connect
from azure.ai.voicelive.models import (
    RequestSession,
    Modality,
    InputAudioFormat,
    OutputAudioFormat,
    ServerVad,
    ServerEventType,
    FunctionTool,
    FunctionCallOutputItem,
    AzureStandardVoice,
)

# Configure logging
logger = logging.getLogger(__name__)


@dataclass
class FunctionCallState:
    """
    Represents the state of an in-flight function call.
    
    Attributes:
        tool_call_id: The unique identifier for this tool call
        function_name: The name of the function being called
        arguments: The parsed arguments for the function call
        start_time: When the function call started
    """
    
    tool_call_id: str
    function_name: str
    arguments: Dict[str, Any]
    start_time: float = field(default_factory=time.time)


@dataclass
class VoiceLiveSession:
    """Represents a VoiceLive API session with function registration capability."""
    
    session_id: str
    connection: Optional[Any] = None
    connection_manager: Optional[Any] = None
    registered_functions: Dict[str, Callable] = field(default_factory=dict)
    function_schemas: List[Dict[str, Any]] = field(default_factory=list)
    instructions: Optional[str] = None
    voice: Optional[Union[str, AzureStandardVoice]] = None
    is_active: bool = False
    event_queue: Optional[asyncio.Queue] = None
    in_flight_function_calls: Dict[str, FunctionCallState] = field(default_factory=dict)


class VoiceLiveHandler:
    """Handles async VoiceLive connections using Azure AI VoiceLive SDK."""
    
    def __init__(self, endpoint: str, api_key: Optional[str] = None, model: str = "gpt-4o-realtime-preview"):
        """
        Initialize the VoiceLive handler.
        
        Args:
            endpoint: The Azure VoiceLive API endpoint URL
            api_key: Optional API key for authentication
            model: The model to use for VoiceLive (default: gpt-4o-realtime-preview)
        """
        self.endpoint = endpoint
        self.api_key = api_key
        self.model = model
        self.sessions: Dict[str, VoiceLiveSession] = {}
        logger.info(f"{self.__class__.__name__} Initialized VoiceLive handler with endpoint: {endpoint}")
    
    def register_function(
        self,
        session_id: str,
        function_name: str,
        function_callable: Callable,
        function_schema: Dict[str, Any]
    ) -> None:
        """
        Register a function for a VoiceLive API session.
        
        Args:
            session_id: The session identifier
            function_name: The name of the function
            function_callable: The callable function to register
            function_schema: The function schema for the API
        """
        if session_id not in self.sessions:
            logger.warning(f"{self.__class__.__name__} Session {session_id} not found, creating new session")
            self.sessions[session_id] = VoiceLiveSession(session_id=session_id)
        
        self.sessions[session_id].registered_functions[function_name] = function_callable
        self.sessions[session_id].function_schemas.append(function_schema)
        logger.info(f"{self.__class__.__name__} Registered function '{function_name}' for session {session_id}")
    
    async def create_session(
        self, 
        session_id: str, 
        instructions: Optional[str] = None,
        voice: Optional[Union[str, AzureStandardVoice]] = None
    ) -> VoiceLiveSession:
        """
        Create a new VoiceLive API session.
        
        Args:
            session_id: Unique identifier for the session
            instructions: Optional system instructions for the assistant
            voice: Optional voice to use for audio output. Can be either:
                   - A string (e.g., 'alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer')
                   - An AzureStandardVoice object for more control (e.g., AzureStandardVoice(name="en-US-Ava:DragonHDLatestNeural"))
            
        Returns:
            VoiceLiveSession: The created session
        """
        if session_id in self.sessions and self.sessions[session_id].is_active:
            logger.warning(f"{self.__class__.__name__} Session {session_id} already exists")
            return self.sessions[session_id]
        
        session = VoiceLiveSession(
            session_id=session_id,
            instructions=instructions,
            voice=voice,
            event_queue=asyncio.Queue()
        )
        self.sessions[session_id] = session
        logger.info(f"{self.__class__.__name__} Created session {session_id}")
        return session
    
    async def connect_to_voicelive(self, session_id: str):
        """
        Establish connection to Azure VoiceLive API using the SDK.
        
        Args:
            session_id: The session identifier
            
        Returns:
            VoiceLiveConnection: The established connection
        """
        session = self.sessions.get(session_id)
        if not session:
            raise ValueError(f"Session {session_id} not found")
        
        try:
            # Create credential
            if self.api_key:
                credential = AzureKeyCredential(self.api_key)
            else:
                credential = DefaultAzureCredential()
            
            # Connect to VoiceLive API using context manager
            connection_manager = connect(
                endpoint=self.endpoint,
                credential=credential,
                model=self.model,
            )
            
            # Enter the context manager to get the actual connection
            connection = await connection_manager.__aenter__()
            
            session.connection = connection
            session.connection_manager = connection_manager  # Store for cleanup
            session.is_active = True
            logger.info(f"{self.__class__.__name__} Connected to VoiceLive API for session {session_id}")
            
            # Configure session with tools if registered
            if session.function_schemas:
                tools = []
                for tool_schema in session.function_schemas:
                    # Convert function schema to FunctionTool object
                    tool = FunctionTool(
                        name=tool_schema.get("name", ""),
                        description=tool_schema.get("description"),
                        parameters=tool_schema.get("parameters")
                    )
                    tools.append(tool)
                
                # Determine voice configuration
                voice_config = session.voice
                if voice_config is None:
                    # Default voice if none provided
                    voice_config = AzureStandardVoice(name="en-US-Ava:DragonHDLatestNeural")
                # else: voice_config is either a string or AzureStandardVoice object - use as-is
                
                # Create session configuration
                request_session = RequestSession(
                    modalities=[Modality.TEXT, Modality.AUDIO],
                    instructions=session.instructions or "You are a helpful insurance claim assistant.",
                    voice=voice_config,
                    input_audio_format=InputAudioFormat.PCM16,
                    output_audio_format=OutputAudioFormat.PCM16,
                    turn_detection=ServerVad(
                        threshold=0.5,
                        prefix_padding_ms=300,
                        silence_duration_ms=500
                    ),
                    tools=tools,
                    tool_choice="auto"  # Use "auto", "none", or "required"
                )
                
                # Update session with tools
                await connection.session.update(session=request_session)
                logger.info(f"{self.__class__.__name__} Session configured with {len(tools)} tools")
            
            return connection
            
        except Exception as e:
            logger.error(f"{self.__class__.__name__} Failed to connect to VoiceLive API: {e}")
            session.is_active = False
            raise
    
    async def handle_server_event(self, event: Any, session_id: str, client_websocket: Optional[Any] = None) -> Optional[Dict[str, Any]]:
        """
        Handle server events from VoiceLive API using match statement.
        
        Args:
            event: The event from the server
            session_id: The session identifier
            client_websocket: Optional client WebSocket connection for sending extension events
            
        Returns:
            Optional response to send back to client
        """
        event_type = event.type if hasattr(event, 'type') else str(event)
        
        match event_type:
            # Session events
            case ServerEventType.SESSION_CREATED | ServerEventType.SESSION_UPDATED:
                logger.info(f"{self.__class__.__name__} Session event: {event_type}")
                return self._event_to_dict(event)
            
            # Conversation events
            case ServerEventType.CONVERSATION_ITEM_CREATED | ServerEventType.CONVERSATION_ITEM_DELETED:
                logger.debug(f"{self.__class__.__name__} Conversation event: {event_type}")
                return self._event_to_dict(event)
            
            # Input audio events
            case ServerEventType.INPUT_AUDIO_BUFFER_SPEECH_STARTED:
                logger.info(f"{self.__class__.__name__} Speech started")
                return self._event_to_dict(event)
            
            case ServerEventType.INPUT_AUDIO_BUFFER_SPEECH_STOPPED:
                logger.info(f"{self.__class__.__name__} Speech stopped")
                return self._event_to_dict(event)
            
            # Response events
            case ServerEventType.RESPONSE_CREATED | ServerEventType.RESPONSE_DONE:
                logger.info(f"{self.__class__.__name__} Response event: {event_type}")
                return self._event_to_dict(event)
            
            case ServerEventType.RESPONSE_AUDIO_DELTA:
                # Fast path for audio: minimal processing, skip detailed logging
                # Audio deltas are high-frequency events - optimize for latency
                return self._event_to_dict(event)
            
            case ServerEventType.RESPONSE_TEXT_DELTA:
                logger.debug(f"{self.__class__.__name__} Response text delta")
                return self._event_to_dict(event)
            
            case ServerEventType.RESPONSE_FUNCTION_CALL_ARGUMENTS_DONE | ServerEventType.RESPONSE_FUNCTION_CALL_ARGUMENTS_DELTA:
                logger.info(f"{self.__class__.__name__} Function call arguments done")
                await self._execute_function_call(session_id, event, client_websocket)
                return self._event_to_dict(event)
            
            case ServerEventType.RESPONSE_AUDIO_TRANSCRIPT_DONE:
                logger.info(f"{self.__class__.__name__} Response audio transcript done {self._event_to_dict(event)}")
                return self._event_to_dict(event)
            
            case ServerEventType.RESPONSE_AUDIO_TRANSCRIPT_DELTA:
                logger.debug(f"{self.__class__.__name__} Response audio transcript delta: {event}")
                return self._event_to_dict(event)
            
            case ServerEventType.RESPONSE_CONTENT_PART_ADDED | ServerEventType.RESPONSE_CONTENT_PART_DONE:
                logger.debug(f"{self.__class__.__name__} Content part event: {event_type}")
                return self._event_to_dict(event)
            
            case ServerEventType.RESPONSE_OUTPUT_ITEM_ADDED | ServerEventType.RESPONSE_OUTPUT_ITEM_DONE:
                logger.debug(f"{self.__class__.__name__} Output item event: {event_type}")
                return self._event_to_dict(event)

            # Error handling
            case ServerEventType.ERROR:
                error_data = getattr(event, 'error', {})
                logger.error(f"{self.__class__.__name__} Error from VoiceLive API: {error_data}")
                return self._event_to_dict(event)
            
            # Unknown event type
            case _:
                logger.warning(f"{self.__class__.__name__} Unknown event type: {event_type}")
                return self._event_to_dict(event)
    
    def _event_to_dict(self, event: Any) -> Dict[str, Any]:
        """
        Convert SDK event object to dictionary.
        
        Args:
            event: The event object from SDK
            
        Returns:
            Dictionary representation of the event
        """
        # Try to use SDK's as_dict() method first (preferred)
        if hasattr(event, 'as_dict') and callable(event.as_dict):
            try:
                result = event.as_dict()
                return result  # type: ignore
            except Exception as e:
                logger.warning(f"{self.__class__.__name__} Failed to call as_dict(): {e}")
        
        # Fallback: try to_dict() method
        if hasattr(event, 'to_dict') and callable(event.to_dict):
            try:
                result = event.to_dict()
                return result  # type: ignore
            except Exception as e:
                logger.warning(f"{self.__class__.__name__} Failed to call to_dict(): {e}")
        
        # Fallback: use __dict__ but include all attributes (not just public ones)
        if hasattr(event, '__dict__'):
            result = {
                "type": event.type if hasattr(event, 'type') else str(type(event).__name__),
            }
            # Include all attributes, even private ones (SDK stores data in private attrs)
            for k, v in event.__dict__.items():
                if k not in result:  # Don't override 'type' if already set
                    result[k] = v
            return result
        
        # Last resort: return basic representation
        return {"type": str(event), "data": str(event)}
    
    async def _execute_function_call(self, session_id: str, event: Any, client_websocket: Optional[Any] = None) -> None:
        """
        Execute a registered function call with tracking and frontend notifications.
        
        This method:
        1. Tracks in-flight function calls using tool_call_id
        2. Enforces maximum of 1 in-flight call (logs warning if more)
        3. Sends extension.function_call_started event to frontend
        4. Executes the function (sync or async)
        5. Sends function output back to VoiceLive API
        6. Sends extension.function_call_completed event to frontend
        7. Triggers response.create to resume assistant responses
        
        Args:
            session_id: The session identifier
            event: The function call event containing call_id, name, and arguments
            client_websocket: Optional client WebSocket connection for sending extension events
        """
        session = self.sessions.get(session_id)
        if not session:
            logger.error(f"{self.__class__.__name__} Session {session_id} not found for function execution")
            return
        
        # Extract function call details
        tool_call_id = getattr(event, 'call_id', None)
        function_name = getattr(event, 'name', None)
        
        if not tool_call_id:
            logger.warning(f"{self.__class__.__name__} No call_id in function call event")
            return
            
        if not function_name:
            logger.warning(f"{self.__class__.__name__} No function name in event")
            return
        
        # Check for multiple in-flight function calls (resilience requirement)
        if len(session.in_flight_function_calls) >= 1:
            logger.warning(
                f"{self.__class__.__name__} MULTIPLE IN-FLIGHT FUNCTION CALLS DETECTED: "
                f"Already have {len(session.in_flight_function_calls)} in-flight call(s), "
                f"now adding '{function_name}' with call_id={tool_call_id}. "
                f"Maximum of 1 is expected. Proceeding anyway."
            )
        
        function_callable = session.registered_functions.get(function_name)
        if not function_callable:
            logger.warning(f"{self.__class__.__name__} Function {function_name} not registered for session {session_id}")
            return
        
        try:
            # Parse arguments
            arguments_str = getattr(event, 'arguments', '{}')
            arguments = json.loads(arguments_str) if isinstance(arguments_str, str) else arguments_str
            
            # Create function call state and track it
            function_call_state = FunctionCallState(
                tool_call_id=tool_call_id,
                function_name=function_name,
                arguments=arguments
            )
            session.in_flight_function_calls[tool_call_id] = function_call_state
            
            logger.info(
                f"{self.__class__.__name__} Executing function {function_name} "
                f"with call_id={tool_call_id}, arguments: {arguments}"
            )
            
            # Send extension.function_call_started event to frontend
            if client_websocket:
                started_event = {
                    "type": "extension.function_call_started",
                    "call_id": tool_call_id,
                    "function_name": function_name,
                    "arguments": arguments,
                    "timestamp": time.time()
                }
                await client_websocket.send_text(json.dumps(started_event))
                logger.info(
                    f"{self.__class__.__name__} Sent extension.function_call_started event "
                    f"for {function_name} (call_id={tool_call_id})"
                )
            
            # Execute the function
            result = await function_callable(**arguments) if asyncio.iscoroutinefunction(function_callable) else function_callable(**arguments)
            logger.info(f"{self.__class__.__name__} Function {function_name} executed successfully with result: {result}")
            
            # Send function result back to VoiceLive API
            if session.connection:
                # Use SDK's conversation resource to submit function result
                await session.connection.conversation.item.create(
                    item=FunctionCallOutputItem(
                        call_id=tool_call_id,
                        output=json.dumps(result)
                    )
                )
                logger.info(f"{self.__class__.__name__} Sent function output for call_id={tool_call_id}")
                
                # Trigger response.create to resume assistant responses
                await session.connection.response.create()
                logger.info(f"{self.__class__.__name__} Triggered response.create after function call")
            
            # Send extension.function_call_completed event to frontend
            if client_websocket:
                completed_event = {
                    "type": "extension.function_call_completed",
                    "call_id": tool_call_id,
                    "function_name": function_name,
                    "arguments": arguments,
                    "result": result,
                    "timestamp": time.time()
                }
                await client_websocket.send_text(json.dumps(completed_event))
                logger.info(
                    f"{self.__class__.__name__} Sent extension.function_call_completed event "
                    f"for {function_name} (call_id={tool_call_id})"
                )
            
            # Remove from in-flight tracking
            if tool_call_id in session.in_flight_function_calls:
                del session.in_flight_function_calls[tool_call_id]
                logger.debug(f"{self.__class__.__name__} Removed call_id={tool_call_id} from in-flight tracking")
                
        except Exception as e:
            logger.error(f"{self.__class__.__name__} Error executing function {function_name} (call_id={tool_call_id}): {e}")
            # Clean up in-flight tracking on error
            if tool_call_id in session.in_flight_function_calls:
                del session.in_flight_function_calls[tool_call_id]
    
    async def proxy_messages(self, client_websocket: Any, session_id: str) -> None:
        """
        Proxy messages between client WebSocket and VoiceLive API.
        
        Args:
            client_websocket: The client WebSocket connection
            session_id: The session identifier
        """
        session = self.sessions.get(session_id)
        if not session:
            logger.error(f"{self.__class__.__name__} Session {session_id} not found")
            return
        
        # Connect to VoiceLive API
        try:
            connection = await self.connect_to_voicelive(session_id)
        except Exception as e:
            logger.error(f"{self.__class__.__name__} Failed to connect to VoiceLive API: {e}")
            await client_websocket.send_text(json.dumps({"error": "Failed to connect to VoiceLive API"}))
            return
        
        # Create tasks for bidirectional message proxying
        logger.info(f"{self.__class__.__name__} Starting proxying messages for session {session_id}")
        client_to_api_task = asyncio.create_task(
            self._forward_client_to_api(client_websocket, connection, session_id)
        )
        api_to_client_task = asyncio.create_task(
            self._forward_api_to_client(connection, client_websocket, session_id)
        )
        logger.info(f"{self.__class__.__name__} Started proxying messages for session {session_id}")

        # Wait for either task to complete (connection closed)
        done, pending = await asyncio.wait(
            [client_to_api_task, api_to_client_task],
            return_when=asyncio.FIRST_COMPLETED
        )
        
        # Cancel remaining tasks
        for task in pending:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
        
        # Clean up
        await self._cleanup_session(session_id)
    
    async def _forward_client_to_api(self, client_websocket, connection, session_id: str) -> None:
        """
        Forward messages from client to VoiceLive API.
        
        All messages are expected to be JSON text messages following the VoiceLive protocol.
        The client is responsible for encoding binary data (e.g., audio) as Base64.
        
        Args:
            client_websocket: The client WebSocket connection
            connection: The VoiceLive API connection
            session_id: The session identifier
        """
        try:
            while True:
                # Receive text message (JSON)
                data = await client_websocket.receive_text()
                logger.debug(f"{self.__class__.__name__} Received message from client: {len(data)} chars")
                
                # Parse and route message based on type
                try:
                    message = json.loads(data)
                    message_type = message.get("type", "")
                    
                    logger.debug(f"{self.__class__.__name__} Message type: {message_type}")
                    
                    # Route to appropriate SDK resource based on message type
                    if message_type.startswith("input_audio_buffer"):
                        if message_type == "input_audio_buffer.append":
                            # Forward audio data (already Base64 encoded by client)
                            audio_data = message.get("audio", "")
                            await connection.input_audio_buffer.append(audio=audio_data)
                            logger.debug(f"{self.__class__.__name__} Forwarded audio chunk ({len(audio_data)} chars)")
                        elif message_type == "input_audio_buffer.commit":
                            await connection.input_audio_buffer.commit()
                            logger.info(f"{self.__class__.__name__} Committed audio buffer")
                        elif message_type == "input_audio_buffer.clear":
                            await connection.input_audio_buffer.clear()
                            logger.info(f"{self.__class__.__name__} Cleared audio buffer")
                    elif message_type == "response.create":
                        # Create response
                        await connection.response.create()
                        logger.info(f"{self.__class__.__name__} Created response")
                    elif message_type == "response.cancel":
                        # Cancel response
                        await connection.response.cancel()
                        logger.info(f"{self.__class__.__name__} Cancelled response")
                    elif message_type == "session.update":
                        # Update session
                        # Would need to convert to RequestSession object
                        logger.warning(f"{self.__class__.__name__} Session update not yet implemented")
                    else:
                        logger.warning(f"{self.__class__.__name__} Unknown message type: {message_type}")
                        
                except json.JSONDecodeError as e:
                    logger.warning(f"{self.__class__.__name__} Received non-JSON message from client: {e}")
                except Exception as e:
                    logger.error(f"{self.__class__.__name__} Error processing message: {e}")
                    
        except Exception as e:
            logger.info(f"{self.__class__.__name__} Client to API forwarding ended: {e}")
    
    async def _forward_api_to_client(self, connection, client_websocket, session_id: str) -> None:
        """
        Forward events from VoiceLive API to client.
        
        Args:
            connection: The VoiceLive API connection
            client_websocket: The client WebSocket connection
            session_id: The session identifier
        """
        try:
            async for event in connection:
                logger.debug(f"{self.__class__.__name__} Received event from API: {event.type if hasattr(event, 'type') else event}")
                
                # Handle the event (pass client_websocket for extension events)
                processed_event = await self.handle_server_event(event, session_id, client_websocket)
                
                # Forward to client
                if processed_event:
                    await client_websocket.send_text(json.dumps(processed_event))
        except Exception as e:
            logger.info(f"{self.__class__.__name__} API to client forwarding ended: {e}")
    
    async def _cleanup_session(self, session_id: str) -> None:
        """
        Clean up a session and close connections.
        
        Args:
            session_id: The session identifier
        """
        session = self.sessions.get(session_id)
        if session:
            if session.connection_manager and session.connection:
                try:
                    await session.connection_manager.__aexit__(None, None, None)
                except Exception as e:
                    logger.warning(f"{self.__class__.__name__} Error closing connection: {e}")
            
            session.is_active = False
            logger.info(f"{self.__class__.__name__} Cleaned up session {session_id}")
    
    def get_session(self, session_id: str) -> Optional[VoiceLiveSession]:
        """
        Get a session by ID.
        
        Args:
            session_id: The session identifier
            
        Returns:
            Optional VoiceLiveSession
        """
        return self.sessions.get(session_id)
    
    def list_registered_functions(self, session_id: str) -> List[str]:
        """
        List all registered functions for a session.
        
        Args:
            session_id: The session identifier
            
        Returns:
            List of function names
        """
        session = self.sessions.get(session_id)
        if session:
            return list(session.registered_functions.keys())
        return []
    
    def get_in_flight_function_calls(self, session_id: str) -> Dict[str, FunctionCallState]:
        """
        Get all in-flight function calls for a session.
        
        Args:
            session_id: The session identifier
            
        Returns:
            Dictionary mapping tool_call_id to FunctionCallState
        """
        session = self.sessions.get(session_id)
        if session:
            return dict(session.in_flight_function_calls)
        return {}
