"""
Speech-to-text proxy with provider fallback chain.

Order: Sarvam (primary) -> AI4Bharat -> Google. Real HTTP calls are TODO for
Phase 1 track D2; this scaffold documents the request/response contract that
the client already speaks.
"""

from fastapi import APIRouter, File, Form, UploadFile

router = APIRouter(prefix="/voice", tags=["voice"])


@router.post("/transcribe")
async def transcribe(
    audio: UploadFile = File(...),
    langs: str = Form("en,hi"),
) -> dict[str, str]:
    _ = await audio.read()  # bytes discarded until D2 wires real providers
    return {
        "transcript": "",
        "provider": "stub",
        "langs": langs,
        "note": "STT provider chain not yet implemented; see Phase 1 track D2.",
    }
