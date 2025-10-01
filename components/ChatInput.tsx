import React from 'react';
import { MicrophoneIcon, StopIcon } from './Icons';

interface ConversationControlsProps {
  isConnected: boolean;
  isConnecting: boolean;
  onStart: () => void;
  onStop: () => void;
}

const ConversationControls: React.FC<ConversationControlsProps> = ({ isConnected, isConnecting, onStart, onStop }) => {
  const isDisabled = isConnecting;
  const buttonAction = isConnected ? onStop : onStart;
  const buttonText = isConnecting ? 'جارٍ الاتصال...' : (isConnected ? 'إنهاء المحادثة' : 'بدء المحادثة');

  return (
    <div className="flex flex-col items-center justify-center p-4">
      <button
        onClick={buttonAction}
        disabled={isDisabled}
        aria-label={buttonText}
        className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 ease-in-out shadow-lg
          ${isConnecting ? 'bg-yellow-500 cursor-wait' : ''}
          ${isConnected ? 'bg-red-600 hover:bg-red-700' : ''}
          ${!isConnected && !isConnecting ? 'bg-brand-secondary hover:bg-brand-primary' : ''}
          focus:outline-none focus:ring-4 focus:ring-opacity-50 ${isConnected ? 'focus:ring-red-400' : 'focus:ring-brand-accent'}`}
      >
        {isConnecting ? (
          <div className="w-8 h-8 border-4 border-t-transparent border-white rounded-full animate-spin"></div>
        ) : isConnected ? (
          <StopIcon />
        ) : (
          <MicrophoneIcon />
        )}
        <span className="absolute -bottom-6 text-xs text-white whitespace-nowrap">{buttonText}</span>
      </button>
    </div>
  );
};

export default ConversationControls;
