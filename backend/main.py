from fastapi import FastAPI
from pydantic import BaseModel
from typing import List
from fastapi.middleware.cors import CORSMiddleware
from deep_translator import GoogleTranslator

app = FastAPI()

app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

class VoiceMapping(BaseModel):
    charName: str
    voiceId: str

class StoryRequest(BaseModel):
    raw_text: str
    mappings: List[VoiceMapping]
    target_lang: str 

@app.post("/convert-story")
async def convert_story(request: StoryRequest):
    # TRANSLATION FEATURE: Translate the entire block of text first
    try:
        # 'auto' detects the input language automatically
        translated_text = GoogleTranslator(source='auto', target=request.target_lang).translate(request.raw_text)
    except Exception as e:
        print(f"Translation Error: {e}")
        translated_text = request.raw_text # Fallback to original if translation fails

    processed = []
    voice_lookup = {m.charName.lower(): m.voiceId for m in request.mappings}
    lines = translated_text.split('\n')
    
    for i, line in enumerate(lines):
        if not line.strip(): continue
        if ":" in line:
            speaker, content = line.split(":", 1)
            char_id = speaker.strip().lower()
            text = content.strip()
            voice = voice_lookup.get(char_id, "M1: Deep Narrator")
        else:
            char_id = "narrator"
            text = line.strip()
            voice = voice_lookup.get("narrator", "M1: Deep Narrator")

        processed.append({
            "id": i,
            "character": char_id.upper(),
            "text": text,
            "voice": voice,
            "lang": request.target_lang
        })
    return {"segments": processed}