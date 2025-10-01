import React from 'react';
import Header from './components/Header';
import CameraFeed from './components/CameraFeed';
import { useCamera } from './hooks/useCamera';
import { useLiveConversation } from './services/geminiService';
import ConversationControls from './components/ChatInput';
import TranscriptionView from './components/ChatWindow';

export default function App() {
  const { videoRef } = useCamera();
  const { 
    isConnected, 
    isConnecting, 
    transcripts, 
    startConversation, 
    stopConversation, 
    error 
  } = useLiveConversation(videoRef);

  return (
    <div className="relative h-screen w-screen bg-brand-dark overflow-hidden">
      <CameraFeed videoRef={videoRef} />
      <div className="absolute inset-0 flex flex-col animate-fade-in">
        <Header isConnected={isConnected} />
        <main className="flex-1 flex flex-col justify-end p-4 md:p-6 bg-gradient-to-t from-black/80 via-black/50 to-transparent">
          <TranscriptionView transcripts={transcripts} />
          <ConversationControls 
            isConnected={isConnected} 
            isConnecting={isConnecting}
            onStart={startConversation} 
            onStop={stopConversation} 
          />
          {error && <p className="text-red-400 text-center p-2 text-sm animate-slide-in-up">{error}</p>}
        </main>
      </div>
    </div>
  );
}
