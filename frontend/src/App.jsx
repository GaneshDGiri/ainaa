import React, { useState, useEffect } from 'react';
import './App.css';

const LANGUAGES = [
  { code: 'en', name: 'English' }, { code: 'mr', name: 'Marathi' },
  { code: 'hi', name: 'Hindi' }, { code: 'ta', name: 'Tamil' },
  { code: 'te', name: 'Telugu' }, { code: 'kn', name: 'Kannada' },
  { code: 'ml', name: 'Malayalam' }, { code: 'fr', name: 'French' },
  { code: 'es', name: 'Spanish' }, { code: 'ja', name: 'Japanese' },
  { code: 'zh', name: 'Chinese' }, { code: 'pt', name: 'Portuguese' }
];

const F_ARCH = ["Seductive/Flirty", "Mature Woman", "Grandma", "Mother", "Sex Slave", "Young Girl", "Strict Boss", "Sweet Nurse"];
const M_ARCH = ["Deep Narrator", "Young Boy", "Mature Father", "Strict Boss", "Villain", "Grandpa"];

const VOICE_LIB = [
  ...Array.from({ length: 40 }, (_, i) => ({ id: `F${i+1}`, name: `F${i+1}: ${F_ARCH[i % F_ARCH.length]}` })),
  ...Array.from({ length: 15 }, (_, i) => ({ id: `M${i+1}`, name: `M${i+1}: ${M_ARCH[i % M_ARCH.length]}` }))
];

export default function App() {
  const [view, setView] = useState("input");
  const [rawText, setRawText] = useState("");
  const [targetLang, setTargetLang] = useState("en");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [segments, setSegments] = useState([]);
  const [mappings, setMappings] = useState([{ charName: 'narrator', voiceId: 'M1: Deep Narrator' }]);

  // Realistic Voice Engine: Modifies pitch and rate based on Persona
  const speakText = (text, voiceLabel, langCode) => {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;

    // Apply Pitch and Rate modifiers to differentiate voices
    if (voiceLabel.includes("Seductive") || voiceLabel.includes("Flirty")) {
      utterance.pitch = 1.3; utterance.rate = 0.85;
    } else if (voiceLabel.includes("Grandma") || voiceLabel.includes("Grandpa")) {
      utterance.pitch = 0.7; utterance.rate = 0.75;
    } else if (voiceLabel.includes("Deep") || voiceLabel.includes("Villain")) {
      utterance.pitch = 0.5; utterance.rate = 0.8;
    } else if (voiceLabel.includes("Young") || voiceLabel.includes("Girl")) {
      utterance.pitch = 1.5; utterance.rate = 1.0;
    } else {
      utterance.pitch = 1.0; utterance.rate = 0.9;
    }

    const voices = window.speechSynthesis.getVoices();
    const isFemale = voiceLabel.startsWith('F');
    
    // Find voice matching language and gender
    const matchedVoice = voices.find(v => 
      v.lang.startsWith(langCode) && 
      (isFemale ? /female|woman|girl|samantha|aura/i.test(v.name) : /male|man|boy|daniel|guy/i.test(v.name))
    );

    utterance.voice = matchedVoice || voices.find(v => v.lang.startsWith(langCode)) || voices[0];
    window.speechSynthesis.speak(utterance);
  };

  const handleConvert = async () => {
    try {
      const res = await fetch('http://localhost:8000/convert-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw_text: rawText, mappings, target_lang: targetLang })
      });
      const data = await res.json();
      if(data.segments?.length > 0) {
        setSegments(data.segments);
        setView("player");
        setCurrentIndex(0);
        speakText(data.segments[0].text, data.segments[0].voice, targetLang);
      }
    } catch (e) { alert("Backend error. Is main.py running?"); }
  };

  return (
    <div className="app">
      {view === "input" && (
        <div className="card">
          <h1>Story Translator</h1>
          <label>Target Language:</label>
          <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)}>
            {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
          <textarea 
            value={rawText} 
            onChange={(e) => setRawText(e.target.value)} 
            placeholder="Narrator: Once upon a time...&#10;Mother: Come here son!" 
          />
          <button className="btn-main" onClick={() => setView("settings")}>Next: Voices</button>
        </div>
      )}

      {view === "settings" && (
        <div className="card">
          <h1>Character Personas</h1>
          <div className="mapping-list">
            {mappings.map((m, i) => (
              <div key={i} className="row">
                <input value={m.charName} onChange={(e) => {const n=[...mappings]; n[i].charName=e.target.value; setMappings(n)}} placeholder="Name" />
                <select value={m.voiceId} onChange={(e) => {const n=[...mappings]; n[i].voiceId=e.target.value; setMappings(n)}}>
                  {VOICE_LIB.map(v => <option key={v.id} value={v.name}>{v.name}</option>)}
                </select>
              </div>
            ))}
            <button className="btn-sec" onClick={() => setMappings([...mappings, {charName: '', voiceId: 'F1: Seductive/Flirty'}])}>+ Character</button>
          </div>
          <button className="btn-main" onClick={handleConvert}>Translate & Play</button>
        </div>
      )}

      {view === "player" && (
        <div className="player">
          <div className="stage">
            <span className="badge">{segments[currentIndex].character}</span>
            <p className="text">{segments[currentIndex].text}</p>
            <p className="sub">{segments[currentIndex].voice}</p>
          </div>
          <div className="controls">
            <button onClick={() => {const p=Math.max(0, currentIndex-1); setCurrentIndex(p); speakText(segments[p].text, segments[p].voice, targetLang)}}>PREV</button>
            <button className="btn-main" onClick={() => {const n=Math.min(segments.length-1, currentIndex+1); setCurrentIndex(n); speakText(segments[n].text, segments[n].voice, targetLang)}}>NEXT</button>
            <button onClick={() => setView("input")}>RESET</button>
          </div>
        </div>
      )}
    </div>
  );
}