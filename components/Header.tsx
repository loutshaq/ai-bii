import React from 'react';

interface HeaderProps {
  isConnected: boolean;
}

const Header: React.FC<HeaderProps> = ({ isConnected }) => {
  return (
    <header className="bg-transparent p-4 text-center absolute top-0 left-0 right-0 z-10">
      <div className="flex items-center justify-center gap-3">
        <h1 className="text-2xl md:text-3xl font-bold text-white tracking-wide" style={{ textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
          🤖 رفيق المحادثة المرئي
        </h1>
        <div className={`w-3 h-3 rounded-full transition-colors ${isConnected ? 'bg-green-400' : 'bg-red-500'}`} title={isConnected ? 'متصل' : 'غير متصل'}></div>
      </div>
    </header>
  );
};

export default Header;
