import React, { useState, useEffect } from 'react';
import './App.css';

const VOICES_DB = [
  ...Array.from({ length: 80 }, (_, i) => ({ id: `F-${i+1}`, name: `Female Voice ${i+1}`, gender: 'female' })),
  ...Array.from({ length: 20 }, (_, i) => ({ id: `M-${i+1}`, name: `Male Voice ${i+1}`, gender: 'male' }))
];

function App() {
  const [rawText, setRawText] = useState("");
  const [characters, setCharacters] = useState([{ name: "Narrator", voiceId: "M-1", search: "" }]);
  const [script, setScript] = useState([]);
  const [currentLine, setCurrentLine] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const handleConvert = async () => {
    const res = await fetch('http://127.0.0.1:8000/convert-story', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw_text: rawText, characters })
    });
    const data = await res.json();
    setScript(data.script);
    setCurrentLine(0);
  };

  useEffect(() => {
    if (isPlaying && script.length > 0 && currentLine < script.length) {
      const line = script[currentLine];
      const utterance = new SpeechSynthesisUtterance(line.text);
      
      // GET SYSTEM VOICES
      const availableVoices = window.speechSynthesis.getVoices();
      
      // LOGIC: If ID starts with 'F', pick a female system voice. If 'M', pick male.
      const isFemale = line.voiceId.startsWith('F');
      const targetVoice = availableVoices.find(v => 
        isFemale ? (v.name.includes('Female') || v.name.includes('Zira') || v.name.includes('Google US English')) 
                 : (v.name.includes('Male') || v.name.includes('David') || v.name.includes('Google UK English Male'))
      );

      if (targetVoice) utterance.voice = targetVoice;
      
      utterance.onend = () => {
        if (currentLine < script.length - 1) {
          setCurrentLine(prev => prev + 1);
        } else {
          setIsPlaying(false);
        }
      };

      window.speechSynthesis.speak(utterance);
    }
    return () => window.speechSynthesis.cancel();
  }, [isPlaying, currentLine, script]);

  return (
    <div className="app-container">
      <div className="glass-card">
        <h3>1. Raw Story</h3>
        <textarea className="story-textarea" placeholder="Mom: Hello!&#10;Son: Hi!" onChange={(e) => setRawText(e.target.value)} />
      </div>

      <div className="glass-card">
        <div className="flex-between">
          <h3>2. Characters</h3>
          <button className="add-btn" onClick={() => setCharacters([...characters, {name:"", voiceId:"F-1", search:""}])}>+</button>
        </div>
        <div className="char-grid">
          {characters.map((char, i) => (
            <div key={i} className="char-card">
              <input placeholder="Name" value={char.name} onChange={(e) => {
                const updated = [...characters];
                updated[i].name = e.target.value;
                setCharacters(updated);
              }} />
              <select value={char.voiceId} onChange={(e) => {
                const updated = [...characters];
                updated[i].voiceId = e.target.value;
                setCharacters(updated);
              }}>
                {VOICES_DB.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
          ))}
        </div>
        <button className="main-btn" onClick={handleConvert}>Prepare Voices</button>
      </div>

      {script.length > 0 && (
        <div className="glass-card">
          <button className="play-btn" onClick={() => setIsPlaying(!isPlaying)}>
            {isPlaying ? "Pause" : "▶ Start Story"}
          </button>
          <div className="script-viewer">
            {script.map((line, idx) => (
              <p key={idx} className={currentLine === idx ? "active" : ""}>
                <strong>{line.speaker}:</strong> {line.text}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;