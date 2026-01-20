import React, { useState, useRef, useEffect } from 'react';
import './App.css';

const LANGUAGES = [
  { code: 'hi', name: 'Hindi' }, { code: 'mr', name: 'Marathi' },
  { code: 'ta', name: 'Tamil' }, { code: 'te', name: 'Telugu' },
  { code: 'ml', name: 'Malayalam' }, { code: 'kn', name: 'Kannada' },
  { code: 'bho', name: 'Bhojpuri' }, { code: 'mai', name: 'Bihari' },
  { code: 'ja', name: 'Japanese' }, { code: 'zh-CN', name: 'Chinese' },
  { code: 'fr', name: 'French' }, { code: 'es-MX', name: 'Spanish (MX)' },
  { code: 'en', name: 'English' }, { code: 'it', name: 'Italian' }
];

// Generate 100 Voice Options for UI
const generateVoices = () => {
  const voices = [];
  
  // Specific Names
  voices.push({ id: 'F1', name: '1: Female: Young Girl' });
  voices.push({ id: 'F2', name: '2: Female: Seductive / Slutty' });
  voices.push({ id: 'F3', name: '3: Female: Submissive' });
  voices.push({ id: 'F4', name: '4: Female: Mature Mother' });
  voices.push({ id: 'F5', name: '5: Female: Strict Boss' });

  for (let i = 6; i <= 80; i++) voices.push({ id: `F${i}`, name: `${i}: Female: Variation` });
  
  voices.push({ id: 'M1', name: '81: Male: Young Boy' });
  for (let i = 2; i <= 20; i++) voices.push({ id: `M${i}`, name: `${80+i}: Male: Variation` });

  return voices;
};

const VOICES_LIB = generateVoices();

export default function App() {
  const [view, setView] = useState("input");
  const [rawText, setRawText] = useState("");
  const [targetLang, setTargetLang] = useState("hi");
  const [characters, setCharacters] = useState([{ name: "Narrator", voiceId: "M2", search: "" }]);
  const [script, setScript] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  
  // Audio Player Ref
  const audioRef = useRef(new Audio());
  const isPlayingRef = useRef(false);

  const updateChar = (i, field, val) => {
    const updated = [...characters];
    updated[i][field] = val;
    setCharacters(updated);
  };

  const handleConvert = async () => {
    if (!rawText) return alert("Enter text!");
    try {
      const res = await fetch('http://127.0.0.1:8000/convert-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw_text: rawText, characters, target_lang: targetLang })
      });
      const data = await res.json();
      setScript(data.script);
      setView("player");
    } catch (e) { alert("Backend Error"); }
  };

  // --- NEW AUDIO ENGINE (FETCH FROM PYTHON) ---
  const speakLine = async (index) => {
    if (index < 0 || index >= script.length) {
      setIsPlaying(false);
      isPlayingRef.current = false;
      return;
    }

    // Stop current audio
    audioRef.current.pause();
    
    setCurrentIndex(index);
    setIsPlaying(true);
    isPlayingRef.current = true;

    const line = script[index];

    try {
      // 1. Request Audio from Python Backend
      const response = await fetch('http://127.0.0.1:8000/generate-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          text: line.text, 
          voiceId: line.voiceId, 
          lang_code: line.lang_code 
        })
      });

      if (!response.ok) throw new Error("Audio generation failed");

      // 2. Play Audio Blob
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      audioRef.current.src = url;
      audioRef.current.play();

      // 3. Handle End of Audio (Next Line)
      audioRef.current.onended = () => {
        if (isPlayingRef.current) {
          speakLine(index + 1);
        }
      };
      
      audioRef.current.onerror = () => {
          console.error("Playback error");
          if(isPlayingRef.current) speakLine(index + 1);
      };

    } catch (err) {
      console.error(err);
      if(isPlayingRef.current) speakLine(index + 1);
    }
  };

  const togglePlay = () => {
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      isPlayingRef.current = false;
    } else {
      speakLine(currentIndex);
    }
  };

  return (
    <div className="container">
      {view === "input" && (
        <div className="card fade-in">
          <h1>Story Translator (High Quality)</h1>
          <div className="form-group">
            <label>Target Language</label>
            <select className="styled-input" value={targetLang} onChange={(e) => setTargetLang(e.target.value)}>
              {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
            <textarea className="styled-textarea" placeholder="Enter story..." onChange={(e) => setRawText(e.target.value)} />
          </div>
          <button className="btn-primary" onClick={() => setView("settings")}>Next ➔</button>
        </div>
      )}

      {view === "settings" && (
        <div className="card fade-in">
          <div className="flex-between"><h2>Assign Voices</h2><button className="btn-circle" onClick={() => setCharacters([...characters, {name:"", voiceId:"F1", search:""}])}>+</button></div>
          <div className="char-grid">
            {characters.map((c, i) => (
              <div key={i} className="char-card">
                <input className="styled-input" placeholder="Name" value={c.name} onChange={(e) => updateChar(i, 'name', e.target.value)} />
                <input className="styled-input search-box" placeholder="Search..." value={c.search || ""} onChange={(e) => updateChar(i, 'search', e.target.value)} />
                <select className="styled-input" value={c.voiceId} onChange={(e) => updateChar(i, 'voiceId', e.target.value)}>
                   {VOICES_LIB
                     .filter(v => v.name.toLowerCase().includes((c.search||"").toLowerCase()))
                     .map(v => <option key={v.id} value={v.id}>{v.name}</option>)
                   }
                </select>
              </div>
            ))}
          </div>
          <button className="btn-primary" onClick={handleConvert}>Generate ➔</button>
        </div>
      )}

      {view === "player" && (
        <div className="card fade-in">
          <div className="player-header">
             <button className={`btn-play ${isPlaying ? 'stop' : 'start'}`} onClick={togglePlay}>
               {isPlaying ? "⏸ PAUSE" : "▶ PLAY AUDIO"}
             </button>
          </div>
          
          <div className="script-container">
            {script.map((line, idx) => (
              <div key={idx} className={`script-line ${currentIndex === idx ? "active" : ""}`} onClick={() => speakLine(idx)}>
                <div className="avatar" style={{background: line.voiceId.startsWith('F') ? '#ec4899' : '#3b82f6'}}>
                  {line.speaker.charAt(0)}
                </div>
                <div className="text-content">
                  <span className="speaker-label">{line.speaker}</span>
                  <p>{line.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="controls-bar">
            <button className="ctrl-btn" onClick={() => speakLine(currentIndex - 1)}>⏮ Prev</button>
            <button className="ctrl-btn replay" onClick={() => speakLine(currentIndex)}>⟳ Replay</button>
            <button className="ctrl-btn" onClick={() => speakLine(currentIndex + 1)}>Next ⏭</button>
          </div>

          <button className="btn-secondary full-width" onClick={() => { audioRef.current.pause(); setView("input"); }}>New Story</button>
        </div>
      )}
    </div>
  );
}