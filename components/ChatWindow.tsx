import React, { useEffect, useRef } from 'react';
import { Transcript } from '../types';

interface TranscriptionViewProps {
  transcripts: Transcript[];
}

const TranscriptionView: React.FC<TranscriptionViewProps> = ({ transcripts }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [transcripts]);
  
  if (transcripts.length === 0) {
    return <div className="h-24"></div>; // Placeholder for spacing
  }

  return (
    <div className="flex-1 flex flex-col justify-end overflow-y-auto max-h-[40vh] mb-4 text-center">
      <div className="flex flex-col gap-2 p-4 rounded-lg bg-black/30 backdrop-blur-sm">
        {transcripts.map(t => (
          <p key={t.id} className={`text-xl md:text-2xl animate-fade-in ${t.source === 'user' ? 'text-brand-accent font-semibold' : 'text-brand-light'} ${!t.isFinal ? 'opacity-60' : ''}`} style={{ textShadow: '0 1px 3px rgba(0,0,0,0.7)' }}>
            <strong className="font-bold">{t.source === 'user' ? 'أنت: ' : 'الرفيق: '}</strong>
            {t.text}
          </p>
        ))}
      </div>
       <div ref={scrollRef} />
    </div>
  );
};

export default TranscriptionView;
