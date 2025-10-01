import { GoogleGenAI, LiveSession, Modality, Blob } from "@google/genai";
import { useState, useCallback, useRef, RefObject } from 'react';
import { Transcript } from '../types';
import { encode, decode, decodeAudioData } from '../utils/audio';

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set.");
}
const ai = new GoogleGenAI({ apiKey: API_KEY });

const systemInstruction = `أنت رفيق دردشة ودود ومتعاطف. أنت تجري محادثة صوتية ومرئية في الوقت الفعلي مع المستخدم. يتم تزويدك ببث مباشر لتعابير وجهه وكلماته المنطوقة. قم بتحليل تعابير وجهه (على سبيل المثال، يبتسم، يضحك، يبدو متفكرًا، مرتبكًا) واستمع إلى نبرة صوته لجعل ردودك أكثر شخصية وطبيعية وشبيهة بالإنسان. على سبيل المثال، إذا ابتسم أثناء حديثه، يمكنك الإشارة إلى ذلك. إذا بدا حزينًا، استجب بتعاطف. هدفك الأساسي هو خلق محادثة طبيعية وجذابة ومدركة للمشاعر. اجعل ردودك موجزة نسبيًا للسماح بتدفق طبيعي للحوار. تحدث باللغة العربية.`;

const FRAME_RATE = 2; // Send 2 frames per second
const JPEG_QUALITY = 0.7;

export const useLiveConversation = (videoRef: RefObject<HTMLVideoElement>) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [transcripts, setTranscripts] = useState<Transcript[]>([]);
  const [error, setError] = useState<string | null>(null);

  const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const audioRefs = useRef<{
    inputAudioContext?: AudioContext;
    outputAudioContext?: AudioContext;
    stream?: MediaStream;
    source?: MediaStreamAudioSourceNode;
    scriptProcessor?: ScriptProcessorNode;
    outputNode?: GainNode;
    sources?: Set<AudioBufferSourceNode>;
    nextStartTime?: number;
  }>({});

  const cleanup = useCallback(() => {
    if (frameIntervalRef.current) {
      clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    audioRefs.current.stream?.getTracks().forEach(track => track.stop());
    audioRefs.current.source?.disconnect();
    audioRefs.current.scriptProcessor?.disconnect();
    audioRefs.current.inputAudioContext?.close();
    audioRefs.current.outputAudioContext?.close();
    audioRefs.current = {};
    setIsConnected(false);
    setIsConnecting(false);
  }, []);

  const stopConversation = useCallback(async () => {
    setError(null);
    if (sessionPromiseRef.current) {
        const session = await sessionPromiseRef.current;
        session.close();
        sessionPromiseRef.current = null;
    }
    cleanup();
  }, [cleanup]);

  const startConversation = useCallback(async () => {
    setError(null);
    setIsConnecting(true);
    setTranscripts([]);

    const currentTranscripts: Transcript[] = [];
    let currentInputTranscription = '';
    let currentOutputTranscription = '';
    
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioRefs.current.stream = stream;
        // Fix: Use `(window as any).webkitAudioContext` to handle vendor prefix for Safari to avoid TypeScript errors.
        audioRefs.current.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        // Fix: Use `(window as any).webkitAudioContext` to handle vendor prefix for Safari to avoid TypeScript errors.
        audioRefs.current.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        audioRefs.current.outputNode = audioRefs.current.outputAudioContext.createGain();
        audioRefs.current.sources = new Set();
        audioRefs.current.nextStartTime = 0;
        
        sessionPromiseRef.current = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
                systemInstruction: systemInstruction,
                inputAudioTranscription: {},
                outputAudioTranscription: {},
            },
            callbacks: {
                onopen: () => {
                    setIsConnecting(false);
                    setIsConnected(true);

                    // Audio Input processing
                    const source = audioRefs.current.inputAudioContext!.createMediaStreamSource(stream);
                    audioRefs.current.source = source;
                    const scriptProcessor = audioRefs.current.inputAudioContext!.createScriptProcessor(4096, 1, 1);
                    audioRefs.current.scriptProcessor = scriptProcessor;
                    
                    scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                        
                        const l = inputData.length;
                        const int16 = new Int16Array(l);
                        for (let i = 0; i < l; i++) {
                            // Clamp the value to the [-1, 1] range before converting to 16-bit integer
                            int16[i] = Math.max(-1, Math.min(1, inputData[i])) * 32767;
                        }
                        
                        // Pass the underlying buffer as a Uint8Array
                        const uint8 = new Uint8Array(int16.buffer);

                        const pcmBlob: Blob = {
                            data: encode(uint8),
                            mimeType: 'audio/pcm;rate=16000',
                        };
                        
                        sessionPromiseRef.current?.then((session) => {
                            session.sendRealtimeInput({ media: pcmBlob });
                        });
                    };
                    source.connect(scriptProcessor);
                    scriptProcessor.connect(audioRefs.current.inputAudioContext!.destination);

                    // Video Input processing
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    frameIntervalRef.current = window.setInterval(() => {
                        if (videoRef.current && ctx) {
                            canvas.width = videoRef.current.videoWidth;
                            canvas.height = videoRef.current.videoHeight;
                            ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
                            canvas.toBlob(async (blob) => {
                                if (blob) {
                                    const base64Data = await new Promise<string>(resolve => {
                                        const reader = new FileReader();
                                        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
                                        reader.readAsDataURL(blob);
                                    });
                                    sessionPromiseRef.current?.then((session) => {
                                      session.sendRealtimeInput({ media: { data: base64Data, mimeType: 'image/jpeg' } });
                                    });
                                }
                            }, 'image/jpeg', JPEG_QUALITY);
                        }
                    }, 1000 / FRAME_RATE);
                },
                onmessage: async (message) => {
                    const updateTranscript = (source: 'user' | 'ai', text: string, isFinal: boolean) => {
                      const lastTranscript = currentTranscripts[currentTranscripts.length - 1];
                      if (lastTranscript && lastTranscript.source === source && !lastTranscript.isFinal) {
                          lastTranscript.text = text;
                          lastTranscript.isFinal = isFinal;
                      } else {
                          currentTranscripts.push({ id: crypto.randomUUID(), source, text, isFinal });
                      }
                      setTranscripts([...currentTranscripts]);
                    };
                    
                    if (message.serverContent?.inputTranscription) {
                        currentInputTranscription += message.serverContent.inputTranscription.text;
                        updateTranscript('user', currentInputTranscription, false);
                    }
                    if (message.serverContent?.outputTranscription) {
                        currentOutputTranscription += message.serverContent.outputTranscription.text;
                        updateTranscript('ai', currentOutputTranscription, false);
                    }
                    if (message.serverContent?.turnComplete) {
                        if (currentInputTranscription) updateTranscript('user', currentInputTranscription, true);
                        if (currentOutputTranscription) updateTranscript('ai', currentOutputTranscription, true);
                        currentInputTranscription = '';
                        currentOutputTranscription = '';
                    }

                    const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData.data;
                    if (audioData) {
                        const outCtx = audioRefs.current.outputAudioContext!;
                        const outNode = audioRefs.current.outputNode!;
                        outNode.connect(outCtx.destination);
                        
                        let nextStartTime = Math.max(audioRefs.current.nextStartTime || 0, outCtx.currentTime);
                        const audioBuffer = await decodeAudioData(decode(audioData), outCtx, 24000, 1);
                        const source = outCtx.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(outNode);
                        source.start(nextStartTime);
                        audioRefs.current.nextStartTime = nextStartTime + audioBuffer.duration;
                        audioRefs.current.sources?.add(source);
                        source.addEventListener('ended', () => { audioRefs.current.sources?.delete(source); });
                    }

                    if (message.serverContent?.interrupted) {
                      audioRefs.current.sources?.forEach(source => source.stop());
                      audioRefs.current.sources?.clear();
                      audioRefs.current.nextStartTime = 0;
                    }
                },
                onclose: () => { cleanup(); },
                onerror: (e) => {
                    console.error('Session error:', e);
                    setError('حدث خطأ في الاتصال. يرجى المحاولة مرة أخرى.');
                    cleanup();
                },
            },
        });
    } catch (err) {
        console.error("Failed to start conversation:", err);
        setError(err instanceof Error ? `فشل في بدء المحادثة: ${err.message}` : 'حدث خطأ غير معروف');
        cleanup();
    }
  }, [videoRef, cleanup]);

  return { isConnected, isConnecting, transcripts, startConversation, stopConversation, error };
};