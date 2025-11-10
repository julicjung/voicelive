"""
FNOL (First Notice of Loss) Tools for VoiceLive Integration.

This module provides function tools for collecting and submitting First Notice of Loss
information during voice-based insurance claim intake conversations.
"""

import json
import logging
from typing import Dict, Any

logger = logging.getLogger(__name__)


async def submit_fnol(
    policy_details: Dict[str, Any],
    loss_details: Dict[str, Any],
    vehicle_or_property_details: Dict[str, Any] | None = None,
    third_party_involvement: Dict[str, Any] | None = None
) -> Dict[str, Any]:
    """
    Submit First Notice of Loss (FNOL) information for a new insurance claim.
    
    This function is called by the VoiceLive assistant when sufficient claim information
    has been collected from the customer. It acknowledges the submission and provides
    a claim reference number.
    
    Args:
        policy_details: Information about the insurance policy and insured person
            - policy_number: The insurance policy number
            - insured_name: Full name of the insured person
        loss_details: Details about the loss event
            - date: Date of the incident (YYYY-MM-DD format)
            - time: Time of the incident (optional)
            - location: Location where the incident occurred
            - description: Brief description of the incident
        vehicle_or_property_details: Details about the damaged vehicle or property (optional)
        third_party_involvement: Information about other parties involved (optional)
        
    Returns:
        Dictionary containing:
            - claim_reference: Unique claim reference number
            - status: Submission status message
    """
    # Log the received FNOL details
    logger.info(f"FNOL submission received for policy: {policy_details.get('policy_number')}")
    logger.debug(f"Loss details: {json.dumps(loss_details, indent=2)}")
    
    # Return acknowledgment with claim reference
    # In a real implementation, this would submit to a claims management system
    return {
        "claim_reference": "CLM-2025-10-30-12345",
        "status": "Your claim has been successfully submitted. A claims adjuster will contact you within 24-48 hours."
    }


async def read_claim_status(claim_number: str) -> Dict[str, Any]:
    """
    Retrieve the current status of an existing insurance claim.
    
    This function is called by the VoiceLive assistant when a customer asks about
    the status of their claim. It returns the current processing status.
    
    Args:
        claim_number: The unique claim reference number (e.g., "CLM-2025-10-30-12345")
        
    Returns:
        Dictionary containing:
            - status: Current claim status description
    """
    # Log the claim status request
    logger.info(f"Claim status requested for claim number: {claim_number}")
    
    # Return hardcoded status
    # In a real implementation, this would query a claims management system
    return {
        "status": "Your claim is currently under review. A claims adjuster has been assigned and will contact you within 24 hours."
    }


# Function schema for VoiceLive API
SUBMIT_FNOL_SCHEMA = {
    "type": "function",
    "name": "submit_fnol",
    "description": (
        "Submits First Notice of Loss (FNOL) information to create a new insurance claim. "
        "Call this function once you have collected all required information from the customer: "
        "policy number, insured name, incident date, location, and description of what happened."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "policy_details": {
                "type": "object",
                "description": "Information about the insurance policy and insured person.",
                "properties": {
                    "policy_number": {
                        "type": "string",
                        "description": "The insurance policy number."
                    },
                    "insured_name": {
                        "type": "string",
                        "description": "Full name of the insured person."
                    }
                },
                "required": ["policy_number", "insured_name"]
            },
            "loss_details": {
                "type": "object",
                "description": "Details about the loss event.",
                "properties": {
                    "date": {
                        "type": "string",
                        "description": "Date of the incident in YYYY-MM-DD format."
                    },
                    "time": {
                        "type": "string",
                        "description": "Time of the incident (optional, e.g., '14:30' or '2:30 PM')."
                    },
                    "location": {
                        "type": "string",
                        "description": "Location where the incident occurred (address, intersection, or landmark)."
                    },
                    "description": {
                        "type": "string",
                        "description": "Brief description of what happened during the incident."
                    }
                },
                "required": ["date", "location", "description"]
            },
            "vehicle_or_property_details": {
                "type": "object",
                "description": "Details about the damaged vehicle or property (optional).",
                "properties": {
                    "type": {
                        "type": "string",
                        "enum": ["vehicle", "property"],
                        "description": "Type of insured item."
                    },
                    "make": {
                        "type": "string",
                        "description": "Make of the vehicle or property brand."
                    },
                    "model": {
                        "type": "string",
                        "description": "Model of the vehicle or property."
                    },
                    "registration": {
                        "type": "string",
                        "description": "Registration number or identifier if applicable."
                    }
                }
            },
            "third_party_involvement": {
                "type": "object",
                "description": "Information about other parties involved in the incident (optional).",
                "properties": {
                    "other_parties": {
                        "type": "array",
                        "description": "List of other parties involved.",
                        "items": {
                            "type": "object",
                            "properties": {
                                "name": {
                                    "type": "string",
                                    "description": "Name of the other party."
                                },
                                "contact": {
                                    "type": "string",
                                    "description": "Contact details of the other party (phone or email)."
                                }
                            }
                        }
                    },
                    "injuries": {
                        "type": "string",
                        "description": "Description of any injuries reported."
                    }
                }
            }
        },
        "required": ["policy_details", "loss_details"]
    }
}


# Function schema for read_claim_status
READ_CLAIM_STATUS_SCHEMA = {
    "type": "function",
    "name": "read_claim_status",
    "description": (
        "Retrieves the current status of an existing insurance claim. "
        "Use this function when a customer asks about the status or progress of their claim. "
        "The customer must provide their claim reference number."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "claim_number": {
                "type": "string",
                "description": "The unique claim reference number (e.g., 'CLM-2025-10-30-12345')."
            }
        },
        "required": ["claim_number"]
    }
}
