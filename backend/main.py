from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import re

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For local dev, allows React to connect
    allow_methods=["*"],
    allow_headers=["*"],
)

class Character(BaseModel):
    name: str
    voiceId: str

class StoryRequest(BaseModel):
    raw_text: str
    characters: List[Character]

@app.post("/convert-story")
async def convert_story(request: StoryRequest):
    lines = request.raw_text.split('\n')
    parsed_script = []
    
    # Create a mapping: {"mom": "F-12", "son": "M-5"}
    voice_map = {c.name.strip().lower(): c.voiceId for c in request.characters}
    
    for line in lines:
        if not line.strip(): continue
        
        # Matches "Name: Dialogue"
        match = re.match(r"^([^:]+):\s*(.*)$", line)
        if match:
            name = match.group(1).strip()
            text = match.group(2).strip()
            # Find selected voice, or default to first character's voice
            v_id = voice_map.get(name.lower(), request.characters[0].voiceId)
            parsed_script.append({"speaker": name, "text": text, "voiceId": v_id})
        else:
            # Lines without a colon use the "Narrator" voice
            v_id = voice_map.get("narrator", request.characters[0].voiceId)
            parsed_script.append({"speaker": "Narrator", "text": line.strip(), "voiceId": v_id})

    return {"script": parsed_script}