import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Check, X, RotateCcw } from 'lucide-react';

interface VoiceDictationBarProps {
  onInsertText: (text: string) => void;
  onClose: () => void;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** Wraps long spoken Bengali/English sentences cleanly so they fit nicely on the SmartBoard */
function wrapSpokenText(text: string, maxChars = 48): string {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars && current) {
      lines.push(current.trim());
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines.join('\n');
}

export const VoiceDictationBar: React.FC<VoiceDictationBarProps> = ({
  onInsertText,
  onClose,
}) => {
  const [lang, setLang] = useState<'bn-BD' | 'en-US'>('bn-BD');
  const [isListening, setIsListening] = useState(false);
  const [finalText, setFinalText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const keepListeningRef = useRef(false);

  const stopRecognition = () => {
    keepListeningRef.current = false;
    setIsListening(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  };

  const startRecognition = (targetLang: 'bn-BD' | 'en-US') => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMsg('আপনার ব্রাউজারে Voice-to-Text সাপোর্ট নেই। অনুগ্রহ করে Google Chrome বা Edge ব্যবহার করুন।');
      return;
    }

    stopRecognition();
    setErrorMsg(null);

    const rec = new Ctor();
    rec.lang = targetLang;
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event) => {
      let interim = '';
      let addedFinal = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          addedFinal += transcript + ' ';
        } else {
          interim += transcript;
        }
      }
      if (addedFinal) {
        setFinalText((prev) => (prev + ' ' + addedFinal).replace(/\s+/g, ' ').trim());
      }
      setInterimText(interim);
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed') {
        setErrorMsg('মাইক্রোফোন পারমিশন দেওয়া হয়নি। ব্রাউজার থেকে Mic Allow করুন।');
        keepListeningRef.current = false;
        setIsListening(false);
      } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setErrorMsg(`Voice error: ${ev.error}`);
      }
    };

    rec.onend = () => {
      if (keepListeningRef.current) {
        try {
          rec.start();
        } catch {
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = rec;
    keepListeningRef.current = true;
    setIsListening(true);
    try {
      rec.start();
    } catch {
      setErrorMsg('মাইক্রোফোন চালু করা যায়নি।');
      setIsListening(false);
    }
  };

  useEffect(() => {
    startRecognition(lang);
    return () => {
      keepListeningRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const combinedText = `${finalText} ${interimText}`.trim();

  const handlePlace = () => {
    if (!combinedText) return;
    onInsertText(wrapSpokenText(combinedText));
    setFinalText('');
    setInterimText('');
  };

  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 w-[92vw] max-w-xl rounded-2xl bg-slate-900/95 border border-indigo-500/50 shadow-2xl backdrop-blur-md p-3.5 text-white">
      {/* Top Row: Status + Language Switch + Close */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <button
            onClick={() => (isListening ? stopRecognition() : startRecognition(lang))}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer ${
              isListening
                ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
            }`}
            title={isListening ? 'Pause Mic' : 'Start Mic'}
          >
            {isListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <span>{isListening ? 'শুনছি... মুখে বলুন' : 'মাইক্রোফোন পজ করা আছে'}</span>
            </div>
            <div className="text-[10px] text-slate-400">
              Voice-to-Text · বাংলা ও ইংরেজি সাপোর্ট
            </div>
          </div>
        </div>

        {/* Language Toggle */}
        <div className="flex items-center gap-1.5">
          <div className="flex p-0.5 rounded-xl bg-slate-800 border border-slate-700 text-[11px] font-semibold">
            <button
              onClick={() => setLang('bn-BD')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                lang === 'bn-BD' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              বাংলা
            </button>
            <button
              onClick={() => setLang('en-US')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                lang === 'en-US' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              English
            </button>
          </div>
          <button
            onClick={() => {
              stopRecognition();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            title="Close Voice Typing"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Transcript Preview / Editable Box */}
      {errorMsg ? (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {errorMsg}
        </div>
      ) : (
        <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-2.5">
          <textarea
            rows={2}
            value={combinedText}
            onChange={(e) => {
              setFinalText(e.target.value);
              setInterimText('');
            }}
            placeholder={
              lang === 'bn-BD'
                ? 'এখন বাংলায় কথা বলুন... (যেমন: "আজকে আমরা নিউটনের গতির সূত্র শিখব")'
                : 'Speak in English now...'
            }
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none resize-none leading-relaxed"
          />
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <button
          onClick={() => {
            setFinalText('');
            setInterimText('');
          }}
          disabled={!combinedText}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-300 flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          মুছুন
        </button>

        <button
          onClick={handlePlace}
          disabled={!combinedText}
          className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer"
        >
          <Check className="w-4 h-4" />
          বোর্ডে বসান (Place on Board)
        </button>
      </div>
    </div>
  );
};
