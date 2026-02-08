import React, { useState, useRef, useEffect } from 'react';
import { generateNewsScript, generateSpeech, processArticles } from './services/geminiService.ts';
import { decodeGeminiAudioData } from './utils/audioUtils.ts';
import { Article, GenerationState, VoiceName } from './types.ts';
import { PlusIcon, TrashIcon, SparklesIcon, PlayIcon, PauseIcon, LinkIcon, DocumentTextIcon, BrieflyLogo } from './components/Icons.tsx';
import AudioVisualizer from './components/AudioVisualizer.tsx';

const PRESET_PERSONAS = [
  "News Anchor",
  "Tech Vlogger",
  "Storyteller",
  "Aristocrat",
  "Sports Caster"
];

const App: React.FC = () => {
  // State
  const [articles, setArticles] = useState<Article[]>([
    { id: '1', title: 'Article 1', content: '', type: 'text' }
  ]);
  const [persona, setPersona] = useState(PRESET_PERSONAS[0]);
  const [voice, setVoice] = useState<VoiceName>(VoiceName.Fenrir);
  const [generationState, setGenerationState] = useState<GenerationState>({ status: 'idle' });
  const [generatedScript, setGeneratedScript] = useState<string | null>(null);
  const [headline, setHeadline] = useState<string | null>(null);
  
  // Audio State
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Refs for Audio Context
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const startTimeRef = useRef<number>(0);
  const pauseTimeRef = useRef<number>(0);

  // Helper to add inputs
  const addArticleInput = () => {
    setArticles([...articles, { id: crypto.randomUUID(), title: `Article ${articles.length + 1}`, content: '', type: 'text' }]);
  };

  const removeArticleInput = (id: string) => {
    if (articles.length === 1) return;
    setArticles(articles.filter(a => a.id !== id));
  };

  const updateArticle = (id: string, updates: Partial<Article>) => {
    setArticles(articles.map(a => a.id === id ? { ...a, ...updates } : a));
  };

  // Main Generation Logic
  const handleGenerate = async () => {
    const validArticles = articles.filter(a => a.content.trim().length > 0);
    if (validArticles.length === 0) {
      alert("Please enter at least one article content or URL.");
      return;
    }

    // Reset Audio
    stopAudio();
    setAudioBuffer(null);
    setGeneratedScript(null);

    try {
      // Step 0: Pre-process (Resolve URLs)
      setGenerationState({ status: 'fetching_content', message: 'Reading sources...' });
      const processedContents = await processArticles(validArticles);

      // Step 1: Summarize
      setGenerationState({ status: 'summarizing', message: 'Writing script...' });
      const summaryResult = await generateNewsScript(processedContents, persona);
      
      setGeneratedScript(summaryResult.script);
      setHeadline(summaryResult.headline);

      // Step 2: TTS
      setGenerationState({ status: 'synthesizing', message: 'Recording audio...' });
      const base64Audio = await generateSpeech(summaryResult.script, voice);
      
      // Step 3: Decode
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const buffer = await decodeGeminiAudioData(base64Audio, ctx);
      
      audioContextRef.current = ctx;
      setAudioBuffer(buffer);
      setDuration(buffer.duration);
      
      // Setup Analyser
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;

      setGenerationState({ status: 'ready' });
    } catch (err: any) {
      console.error(err);
      setGenerationState({ status: 'error', message: err.message || "Something went wrong." });
    }
  };

  // Audio Control Logic
  const playAudio = async () => {
    if (!audioBuffer || !audioContextRef.current) return;
    const ctx = audioContextRef.current;

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    
    // Connect nodes
    if (analyserRef.current) {
      source.connect(analyserRef.current);
      analyserRef.current.connect(ctx.destination);
    } else {
      source.connect(ctx.destination);
    }

    sourceNodeRef.current = source;
    
    // Calculate start time
    const offset = pauseTimeRef.current % audioBuffer.duration;
    startTimeRef.current = ctx.currentTime - offset;
    
    source.start(0, offset);
    setIsPlaying(true);

    source.onended = () => {
      if (ctx.currentTime - startTimeRef.current >= audioBuffer.duration) {
        setIsPlaying(false);
        pauseTimeRef.current = 0;
        setCurrentTime(0);
      }
    };
  };

  const pauseAudio = () => {
    if (sourceNodeRef.current && audioContextRef.current) {
      sourceNodeRef.current.stop();
      pauseTimeRef.current = audioContextRef.current.currentTime - startTimeRef.current;
      setIsPlaying(false);
    }
  };

  const stopAudio = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) { }
    }
    setIsPlaying(false);
    pauseTimeRef.current = 0;
    setCurrentTime(0);
  };

  const togglePlay = () => {
    if (isPlaying) {
      pauseAudio();
    } else {
      playAudio();
    }
  };

  const formatTime = (time: number) => {
    const min = Math.floor(time / 60);
    const sec = Math.floor(time % 60);
    return `${min}:${sec.toString().padStart(2, '0')}`;
  };

  // Update progress bar
  useEffect(() => {
    let rafId: number;
    const updateProgress = () => {
      if (isPlaying && audioContextRef.current) {
        const time = audioContextRef.current.currentTime - startTimeRef.current;
        setCurrentTime(Math.min(time, duration));
        rafId = requestAnimationFrame(updateProgress);
      }
    };

    if (isPlaying) {
      updateProgress();
    } else {
      cancelAnimationFrame(rafId!);
    }
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, duration]);

  const isLoading = generationState.status !== 'idle' && generationState.status !== 'ready' && generationState.status !== 'error';

  return (
    <div className="min-h-screen relative overflow-x-hidden text-slate-800 font-sans selection:bg-violet-200">
      
      {/* Background blobs */}
      <div className="fixed inset-0 z-0 bg-slate-50">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-violet-200/40 blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-200/40 blur-[120px] animate-pulse delay-700" />
      </div>

      {/* Floating Header */}
      <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50">
        <div className="glass-panel px-6 py-2 rounded-full flex items-center gap-3 shadow-xl shadow-black/5">
          <div className="text-cyan-500">
            <BrieflyLogo className="w-8 h-8" />
          </div>
          <span className="font-bold text-slate-800 tracking-tight text-lg">Briefly</span>
        </div>
      </div>

      <main className="relative z-10 max-w-3xl mx-auto px-6 pt-32 pb-40 flex flex-col gap-10">
        
        {/* Hero */}
        <div className="text-center space-y-4 mb-8">
          <h1 className="text-5xl md:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.1]">
            Your Commute, <br/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-500 to-blue-600">Reimagined.</span>
          </h1>
          <p className="text-lg text-slate-500 font-medium max-w-lg mx-auto leading-relaxed">
            Turn articles into a personalized audio show. <br className="hidden md:block"/> Just paste links or text below.
          </p>
        </div>

        {/* Input Cards Stack */}
        <section className="flex flex-col gap-6">
          {articles.map((article, index) => (
            <div 
              key={article.id} 
              className="glass-panel p-1 rounded-3xl shadow-sm transition-all duration-300 hover:shadow-md group"
            >
              <div className="bg-white/50 rounded-[20px] p-6 border border-white/50">
                <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-3">
                     <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-[10px] font-bold text-slate-500">
                       {index + 1}
                     </span>
                     
                     {/* Segmented Toggle */}
                     <div className="flex items-center bg-slate-100/80 p-1 rounded-lg border border-slate-200/50">
                        <button
                          onClick={() => updateArticle(article.id, { type: 'text', content: '' })}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-bold transition-all duration-200 ${article.type === 'text' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                          <DocumentTextIcon className="w-3.5 h-3.5" />
                          Text
                        </button>
                        <button
                          onClick={() => updateArticle(article.id, { type: 'url', content: '' })}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-bold transition-all duration-200 ${article.type === 'url' ? 'bg-white text-cyan-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                          <LinkIcon className="w-3.5 h-3.5" />
                          Link
                        </button>
                     </div>
                  </div>

                  {articles.length > 1 && (
                    <button 
                      onClick={() => removeArticleInput(article.id)}
                      className="text-slate-300 hover:text-red-500 transition-colors p-2 rounded-full hover:bg-red-50"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>
                
                {article.type === 'text' ? (
                  <textarea
                    className="w-full min-h-[100px] bg-transparent resize-y outline-none text-slate-800 placeholder:text-slate-300 text-sm font-medium leading-relaxed"
                    placeholder="Paste the full article content here..."
                    value={article.content}
                    onChange={(e) => updateArticle(article.id, { content: e.target.value })}
                  />
                ) : (
                  <input
                    type="url"
                    className="w-full bg-transparent outline-none text-slate-800 placeholder:text-slate-300 text-sm font-medium h-10 border-b border-transparent focus:border-cyan-200 transition-colors"
                    placeholder="https://example.com/interesting-article"
                    value={article.content}
                    onChange={(e) => updateArticle(article.id, { content: e.target.value })}
                  />
                )}
              </div>
            </div>
          ))}

          <button
            onClick={addArticleInput}
            className="group flex items-center justify-center gap-2 py-4 rounded-3xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-cyan-300 hover:text-cyan-500 transition-all duration-300 bg-white/30"
          >
            <div className="bg-white p-1 rounded-full shadow-sm group-hover:scale-110 transition-transform">
               <PlusIcon className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold">Add Another Article</span>
          </button>
        </section>

        {/* Configuration Grid */}
        <section className="grid md:grid-cols-2 gap-6">
          
          {/* Persona Selection */}
          <div className="glass-panel p-6 rounded-3xl">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Vibe</h3>
            <div className="flex flex-wrap gap-2">
              {PRESET_PERSONAS.map(p => (
                <button
                  key={p}
                  onClick={() => setPersona(p)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all duration-200 ${
                    persona === p 
                    ? 'bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-900/20 scale-105' 
                    : 'bg-white border-slate-100 text-slate-500 hover:border-slate-300'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Voice Selection */}
          <div className="glass-panel p-6 rounded-3xl">
             <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Voice</h3>
             <div className="grid grid-cols-5 gap-2">
                {[VoiceName.Fenrir, VoiceName.Puck, VoiceName.Kore, VoiceName.Zephyr, VoiceName.Charon].map((v) => (
                  <button
                    key={v}
                    onClick={() => setVoice(v)}
                    className={`aspect-square rounded-xl flex items-center justify-center text-[10px] font-bold border transition-all duration-200 ${
                      voice === v 
                      ? 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white border-transparent shadow-lg shadow-blue-500/30 scale-110' 
                      : 'bg-white border-slate-100 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    {v.substring(0, 2)}
                  </button>
                ))}
             </div>
             <div className="mt-3 text-center text-xs font-medium text-slate-500">
               Selected: <span className="text-cyan-600">{voice}</span>
             </div>
          </div>
        </section>

        {/* Status Messages */}
        {generationState.status === 'error' && (
          <div className="p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100 text-sm font-medium text-center animate-shake">
             {generationState.message}
          </div>
        )}

        {/* Generate Button Area */}
        <div className="flex justify-center pt-4 pb-12">
           <button
             onClick={handleGenerate}
             disabled={isLoading}
             className={`
               relative group overflow-hidden rounded-full transition-all duration-500
               ${isLoading ? 'w-16 h-16 bg-slate-900 cursor-wait' : 'w-full md:w-auto md:px-12 py-5 bg-slate-900 hover:bg-slate-800 shadow-2xl shadow-slate-900/30 hover:shadow-slate-900/40 hover:-translate-y-1'}
             `}
           >
             <div className="relative z-10 flex items-center justify-center gap-3 text-white font-bold tracking-wide">
                {isLoading ? (
                  <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <SparklesIcon className="w-5 h-5 text-cyan-300" />
                    <span>Generate Briefing</span>
                  </>
                )}
             </div>
           </button>
           {isLoading && (
              <div className="absolute mt-20 text-xs font-bold text-slate-400 animate-pulse uppercase tracking-widest">
                {generationState.message}
              </div>
           )}
        </div>

      </main>

      {/* Persistent Player Modal (Bottom Sheet style) */}
      <div 
        className={`fixed bottom-0 left-0 right-0 z-40 transition-transform duration-500 cubic-bezier(0.32, 0.72, 0, 1) ${
          generationState.status === 'ready' ? 'translate-y-0' : 'translate-y-[110%]'
        }`}
      >
        <div className="max-w-3xl mx-auto px-4 pb-6">
          <div className="glass-panel-dark rounded-[32px] p-2 shadow-2xl shadow-black/20 border-slate-700/50 backdrop-blur-2xl bg-slate-900/95">
            <div className="flex flex-col md:flex-row gap-2">
              
              {/* Visualizer & Controls */}
              <div className="relative flex-1 bg-slate-800/50 rounded-[24px] p-6 overflow-hidden group">
                 {/* Visualizer Background */}
                 <div className="absolute inset-0 opacity-40 mix-blend-overlay">
                    <AudioVisualizer analyser={analyserRef.current} isPlaying={isPlaying} />
                 </div>
                 
                 <div className="relative z-10 flex flex-col justify-between h-full gap-6">
                    <div>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/5 backdrop-blur-sm mb-4">
                        <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"></div>
                        <span className="text-[10px] font-bold text-white/80 tracking-wide uppercase">AI Generated</span>
                      </div>
                      <h3 className="text-xl md:text-2xl font-bold text-white leading-tight mb-1 line-clamp-1">{headline}</h3>
                      <p className="text-slate-400 text-sm font-medium">{persona} • {voice}</p>
                    </div>

                    <div className="flex items-center gap-6">
                       <button
                          onClick={togglePlay}
                          className="w-14 h-14 flex items-center justify-center rounded-full bg-white text-slate-900 hover:scale-105 active:scale-95 transition-all shadow-lg shadow-white/10"
                        >
                          {isPlaying ? <PauseIcon className="w-6 h-6" /> : <PlayIcon className="w-6 h-6 ml-1" />}
                        </button>

                        <div className="flex-1 space-y-2">
                           <div 
                              className="h-1.5 bg-slate-700 rounded-full overflow-hidden cursor-pointer group/bar"
                              onClick={(e) => {
                                if (!audioBuffer || !audioContextRef.current) return;
                                const rect = e.currentTarget.getBoundingClientRect();
                                const x = e.clientX - rect.left;
                                const percent = x / rect.width;
                                const newTime = percent * duration;
                                if (isPlaying) stopAudio();
                                pauseTimeRef.current = newTime;
                                setCurrentTime(newTime);
                                playAudio();
                              }}
                            >
                              <div 
                                className="h-full bg-gradient-to-r from-cyan-400 to-blue-400 rounded-full relative" 
                                style={{ width: `${(currentTime / duration) * 100}%` }}
                              >
                                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-md opacity-0 group-hover/bar:opacity-100 transition-opacity" />
                              </div>
                           </div>
                           <div className="flex justify-between text-[10px] font-bold text-slate-500 tabular-nums tracking-wider">
                              <span>{formatTime(currentTime)}</span>
                              <span>{formatTime(duration)}</span>
                           </div>
                        </div>
                    </div>
                 </div>
              </div>

              {/* Script Peek (Desktop) */}
              <div className="hidden md:block w-64 bg-slate-800/30 rounded-[24px] p-6 border border-white/5 overflow-hidden relative">
                 <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Transcript</h4>
                 <div className="text-xs text-slate-300 leading-relaxed h-32 overflow-y-auto pr-2 custom-scrollbar mask-image-gradient">
                    {generatedScript}
                 </div>
              </div>

            </div>
          </div>
        </div>
      </div>

    </div>
  );
};

export default App;
