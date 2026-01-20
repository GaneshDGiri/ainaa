from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel
from typing import List
import re
import edge_tts
import asyncio
import io
from googletrans import Translator

app = FastAPI()
translator = Translator()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class Character(BaseModel):
    name: str
    voiceId: str

class StoryRequest(BaseModel):
    raw_text: str
    characters: List[Character]
    target_lang: str 

class AudioRequest(BaseModel):
    text: str
    voiceId: str
    lang_code: str

# --- 1. BASE VOICES FOR LANGUAGES ---
# We map your language codes to Edge-TTS Neural Voices
LANG_VOICE_MAP = {
    'hi': {'F': 'hi-IN-SwaraNeural', 'M': 'hi-IN-MadhurNeural'},
    'mr': {'F': 'mr-IN-AarohiNeural', 'M': 'mr-IN-ManoharNeural'},
    'ta': {'F': 'ta-IN-PallaviNeural', 'M': 'ta-IN-ValluvarNeural'},
    'te': {'F': 'te-IN-ShrutiNeural', 'M': 'te-IN-MohanNeural'},
    'ml': {'F': 'ml-IN-SobhanaNeural', 'M': 'ml-IN-MidhunNeural'},
    'kn': {'F': 'kn-IN-SapnaNeural', 'M': 'kn-IN-GaganNeural'},
    'bho': {'F': 'hi-IN-SwaraNeural', 'M': 'hi-IN-MadhurNeural'}, # Fallback to Hindi
    'mai': {'F': 'hi-IN-SwaraNeural', 'M': 'hi-IN-MadhurNeural'},
    'ja': {'F': 'ja-JP-NanamiNeural', 'M': 'ja-JP-KeitaNeural'},
    'zh-CN': {'F': 'zh-CN-XiaoxiaoNeural', 'M': 'zh-CN-YunxiNeural'},
    'fr': {'F': 'fr-FR-DeniseNeural', 'M': 'fr-FR-HenriNeural'},
    'es-MX': {'F': 'es-MX-DaliaNeural', 'M': 'es-MX-JorgeNeural'},
    'en': {'F': 'en-US-AriaNeural', 'M': 'en-US-GuyNeural'},
    'it': {'F': 'it-IT-ElsaNeural', 'M': 'it-IT-IsaccoNeural'}
}

# --- 2. GENERATE 100 VOICE CONFIGURATIONS (Pitch/Rate) ---
def get_voice_params(voice_id):
    """Returns pitch and rate adjustments based on Voice ID"""
    vid = int(re.search(r'\d+', voice_id).group())
    is_female = voice_id.startswith('F')
    
    pitch = "+0Hz"
    rate = "+0%"

    # SPECIAL VOICES
    if is_female:
        if vid == 1: return "+40Hz", "+10%"  # Young Girl
        if vid == 2: return "-15Hz", "-10%"  # Seductive / Slutty (Deep & Slow)
        if vid == 3: return "+20Hz", "-5%"   # Soft / Submissive
        if vid == 4: return "-10Hz", "+0%"   # Mature Mother
        if vid == 5: return "-5Hz", "+10%"   # Strict Boss
    else:
        if vid == 1: return "+50Hz", "+10%"  # Young Boy
    
    # PROCEDURAL GENERATION FOR THE REST (6-100)
    # This ensures every ID has a unique sound
    import random
    random.seed(vid) # Consistent random based on ID
    
    p_val = random.randint(-30, 40)
    r_val = random.randint(-15, 20)
    
    pitch = f"{p_val:+d}Hz"
    rate = f"{r_val:+d}%"
    
    return pitch, rate

@app.post("/convert-story")
async def convert_story(request: StoryRequest):
    lines = request.raw_text.split('\n')
    parsed_script = []
    voice_map = {c.name.strip().lower(): c.voiceId for c in request.characters}
    
    for line in lines:
        if not line.strip(): continue
        
        match = re.match(r"^([^:]+):\s*(.*)$", line)
        if match:
            speaker = match.group(1).strip()
            text = match.group(2).strip()
        else:
            speaker = "Narrator"
            text = line.strip()
        
        try:
            if request.target_lang == 'en':
                translated_text = text
            else:
                translated = translator.translate(text, dest=request.target_lang)
                translated_text = translated.text
        except:
            translated_text = text
        
        v_id = voice_map.get(speaker.lower(), "M1")
        
        parsed_script.append({
            "speaker": speaker, 
            "text": translated_text,
            "voiceId": v_id,
            "lang_code": request.target_lang
        })

    return {"script": parsed_script}

@app.post("/generate-audio")
async def generate_audio(req: AudioRequest):
    """Generates MP3 audio with specific Pitch/Rate modifications"""
    
    # 1. Select Base Voice for Language
    gender = 'F' if req.voiceId.startswith('F') else 'M'
    base_voice = LANG_VOICE_MAP.get(req.lang_code, LANG_VOICE_MAP['en'])[gender]
    
    # 2. Get Pitch/Rate Modifiers
    pitch, rate = get_voice_params(req.voiceId)
    
    # 3. Generate Audio using Edge TTS
    communicate = edge_tts.Communicate(req.text, base_voice, pitch=pitch, rate=rate)
    
    # 4. Stream to memory
    audio_data = b""
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_data += chunk["data"]
            
    # 5. Return audio bytes directly
    return Response(content=audio_data, media_type="audio/mpeg")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)