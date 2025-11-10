"""
Entry point script for running the Claim Intake API server.

This script can be run directly with: uv run run.py
"""

if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "src.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        reload_dirs=["src"],  # Only watch the src directory
        log_level="info",
    )
