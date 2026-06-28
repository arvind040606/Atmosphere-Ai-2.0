import { useState, useEffect, useRef } from "react";
import { Sparkles, Play, Square, Loader2, Volume2, ShieldCheck, Heart, Navigation } from "lucide-react";
import { WeatherData, WeatherInsight } from "../types";

interface AIBriefingProps {
  weatherData: WeatherData;
}

export default function AIBriefing({ weatherData }: AIBriefingProps) {
  const [insight, setInsight] = useState<WeatherInsight | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isTtsLoading, setIsTtsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Fetch AI meteorological insights
  useEffect(() => {
    if (!weatherData) return;

    const fetchAIInsights = async () => {
      setIsLoading(true);
      try {
        const response = await fetch("/api/ai-insight", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            weatherData,
            contextPrompt: `Formulate a detailed, premium meteorological analysis for ${weatherData.location.name}. Tell us what is expected over the next cycle, and give precise recommendations.`,
          }),
        });
        if (response.ok) {
          const data = await response.json();
          setInsight(data);
        }
      } catch (err) {
        console.error("Failed to fetch AI insights:", err);
      } finally {
        setIsLoading(false);
      }
    };

    // Reset TTS state if location changes
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setIsPlaying(false);
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
    }

    fetchAIInsights();

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [weatherData]);

  // Helper to wrap raw mono 24kHz 16-bit PCM in a valid WAV container for standard browser playback
  const addWavHeader = (pcmBuffer: ArrayBuffer, sampleRate: number = 24000): Blob => {
    const numOfChan = 1;
    const bitsPerSample = 16;
    const byteRate = sampleRate * numOfChan * (bitsPerSample / 8);
    const blockAlign = numOfChan * (bitsPerSample / 8);
    const dataLen = pcmBuffer.byteLength;
    const wavHeader = new ArrayBuffer(44);
    const view = new DataView(wavHeader);

    const writeString = (v: DataView, offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        v.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeString(view, 0, "RIFF");
    view.setUint32(4, 36 + dataLen, true);
    writeString(view, 8, "WAVE");
    writeString(view, 12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // Linear PCM
    view.setUint16(22, numOfChan, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeString(view, 36, "data");
    view.setUint32(40, dataLen, true);

    return new Blob([wavHeader, pcmBuffer], { type: "audio/wav" });
  };

  // Handle Text-to-Speech Playback
  const handleListenBriefing = async () => {
    if (isPlaying) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      setIsPlaying(false);
      return;
    }

    if (!insight) return;

    setIsTtsLoading(true);
    const fullBriefingText = `Weather Outlook: ${insight.summary} Recommended: ${insight.clothing}`;

    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: fullBriefingText }),
      });

      if (response.ok) {
        const { audio: base64Audio } = await response.json();
        
        // Decode base64 to binary ArrayBuffer
        const binary = atob(base64Audio);
        const buffer = new ArrayBuffer(binary.length);
        const bytes = new Uint8Array(buffer);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }

        // Add 44-byte WAV header for raw 24kHz PCM and create Blob URL
        const wavBlob = addWavHeader(buffer, 24000);
        const audioUrl = URL.createObjectURL(wavBlob);

        const newAudio = new Audio(audioUrl);
        audioRef.current = newAudio;

        newAudio.onended = () => {
          setIsPlaying(false);
          audioRef.current = null;
        };

        newAudio.play();
        setIsPlaying(true);
      } else {
        throw new Error("TTS server endpoint failed with non-200 status");
      }
    } catch (err) {
      console.warn("Server TTS failed, falling back to browser SpeechSynthesis API:", err);
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(fullBriefingText);
        utterance.rate = 1.0;
        utterance.pitch = 1.05;

        // Find standard English voice
        const voices = window.speechSynthesis.getVoices();
        const englishVoice = voices.find(v => v.lang.startsWith("en-") && v.name.includes("Google")) || 
                             voices.find(v => v.lang.startsWith("en-")) || 
                             voices[0];
        if (englishVoice) {
          utterance.voice = englishVoice;
        }

        utterance.onend = () => {
          setIsPlaying(false);
        };
        utterance.onerror = () => {
          setIsPlaying(false);
        };

        setIsPlaying(true);
        window.speechSynthesis.speak(utterance);
      } else {
        console.error("Browser SpeechSynthesis is not supported.");
      }
    } finally {
      setIsTtsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div id="ai-briefing-loading" className="p-5 sm:p-8 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-2xl shadow-2xl flex flex-col items-center justify-center space-y-4 min-h-[220px] transition-all duration-500">
        <Loader2 className="w-8 h-8 text-blue-500 dark:text-blue-400 animate-spin" />
        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-widest uppercase">
          Synchronizing Atmospheric AI Insights...
        </span>
      </div>
    );
  }

  if (!insight) return null;

  return (
    <div
      id="atmosphere-ai-briefing-panel"
      className="p-5 sm:p-8 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-2xl shadow-2xl flex flex-col justify-between hover:border-blue-500/20 dark:hover:border-blue-500/20 transition-all duration-500 relative overflow-hidden"
    >
      {/* Decorative background glow */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Header with actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-blue-500 dark:text-blue-400 animate-pulse" />
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-widest uppercase">
            Meteorological Intelligence Briefing
          </span>
        </div>

        {/* Listen to Briefing Button */}
        <button
          id="listen-briefing-btn"
          onClick={handleListenBriefing}
          disabled={isTtsLoading}
          className={`flex items-center justify-center space-x-2 py-1.5 px-4 rounded-full text-xs font-semibold backdrop-blur-md transition-all duration-300 w-full sm:w-auto ${
            isPlaying
              ? "bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/30"
              : "bg-blue-600/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 hover:bg-blue-600/20"
          }`}
        >
          {isTtsLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500 dark:text-blue-400" />
          ) : isPlaying ? (
            <Square className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
          ) : (
            <Play className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          )}
          <span>{isTtsLoading ? "Generating Audio..." : isPlaying ? "Mute Briefing" : "Listen Briefing"}</span>
        </button>
      </div>

      {/* Main Insight Typography */}
      <div className="space-y-6">
        <div className="flex flex-col space-y-2">
          <p className="text-lg font-light text-slate-800 dark:text-white leading-relaxed tracking-tight">
            {insight.summary}
          </p>
        </div>

        {/* Dynamic Waveform Visualization when playing */}
        {isPlaying && (
          <div className="flex items-center space-x-1.5 py-2.5 px-4 bg-slate-100/50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/50 rounded-2xl w-fit animate-pulse">
            <Volume2 className="w-4 h-4 text-blue-500 dark:text-blue-400 animate-bounce" />
            <div className="flex items-end space-x-1 h-3 shrink-0">
              <div className="w-0.5 h-3 bg-blue-500 dark:bg-blue-400 animate-[bounce_1s_infinite_100ms]" />
              <div className="w-0.5 h-2.5 bg-blue-500 dark:bg-blue-400 animate-[bounce_1.2s_infinite_300ms]" />
              <div className="w-0.5 h-3.5 bg-blue-500 dark:bg-blue-400 animate-[bounce_0.8s_infinite_500ms]" />
              <div className="w-0.5 h-1.5 bg-blue-500 dark:bg-blue-400 animate-[bounce_1.4s_infinite_200ms]" />
              <div className="w-0.5 h-3 bg-blue-500 dark:bg-blue-400 animate-[bounce_1.1s_infinite_400ms]" />
            </div>
            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold tracking-widest uppercase ml-1.5">
              BROADCASTING LIVE METEOROLOGICAL BRIEFING
            </span>
          </div>
        )}

        {/* Advice Bento Grid Subcomponents */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-slate-200/60 dark:border-slate-800/50 pt-6">
          <div className="flex space-x-3.5">
            <div className="p-2.5 bg-blue-500/10 border border-blue-500/10 rounded-xl h-fit">
              <ShieldCheck className="w-4 h-4 text-blue-500 dark:text-blue-400" />
            </div>
            <div className="flex flex-col space-y-1">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                Sartorial Advice
              </span>
              <span className="text-xs text-slate-700 dark:text-slate-300 leading-normal">
                {insight.clothing}
              </span>
            </div>
          </div>

          <div className="flex space-x-3.5">
            <div className="p-2.5 bg-teal-500/10 border border-teal-500/10 rounded-xl h-fit">
              <Heart className="w-4 h-4 text-teal-500 dark:text-teal-400" />
            </div>
            <div className="flex flex-col space-y-1">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                Activity Advisory
              </span>
              <span className="text-xs text-slate-700 dark:text-slate-300 leading-normal">
                {insight.activityRecommendation}
              </span>
            </div>
          </div>

          <div className="flex space-x-3.5">
            <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/10 rounded-xl h-fit">
              <Navigation className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
            </div>
            <div className="flex flex-col space-y-1">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                Outlook Analysis
              </span>
              <span className="text-xs text-slate-700 dark:text-slate-300 leading-normal">
                {insight.forecastInsight}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
