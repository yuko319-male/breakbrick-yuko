"use client";

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

export default function Home() {
  const [name, setName] = useState('');
  const router = useRouter();

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('사용자 이름을 입력해주세요!');
      return;
    }
    // Store name in localStorage to use in the game
    if (typeof window !== 'undefined') {
      localStorage.setItem('breakout_player_name', name);
    }
    router.push('/game');
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center font-mono overflow-hidden">
      <div className="text-center space-y-6 p-12 rounded-3xl border border-white/5 bg-white/5 backdrop-blur-xl shadow-[0_0_100px_rgba(0,242,255,0.1)] relative z-10">
        
        {/* Mascot Image */}
        <div className="flex justify-center mb-2">
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-cyan-400 to-rose-400 rounded-full blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
            <Image 
              src="/mascot.jpg" 
              alt="INU Mascot" 
              width={160} 
              height={160} 
              className="relative rounded-full hover:scale-110 transition-transform duration-300"
            />
          </div>
        </div>

        <h1 className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-tr from-cyan-400 via-white to-rose-500 animate-pulse tracking-tighter">
          INU<br />벽돌깨기
        </h1>
        
        <p className="text-slate-400 max-w-sm mx-auto leading-relaxed uppercase text-[10px] tracking-[0.2em] mb-4">
          인천대학교 마스코트 횃불이와 함께하는<br />다이나믹 아케이드 게임
        </p>

        {/* Input Form */}
        <form onSubmit={handleStart} className="space-y-4 max-w-xs mx-auto">
          <div className="relative">
            <input
              type="text"
              placeholder="ENTER PLAYER NAME"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-6 py-3 bg-slate-900 border border-white/10 rounded-xl text-white text-center focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all placeholder:text-slate-700"
              maxLength={15}
            />
          </div>

          <button 
            type="submit"
            className="w-full group relative inline-flex items-center justify-center px-10 py-4 font-bold text-white transition-all duration-200 bg-cyan-600 font-pj rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-600 hover:bg-cyan-500 hover:scale-[1.02] active:scale-95"
          >
            <span className="relative uppercase tracking-widest">START MISSION</span>
            <div className="absolute -inset-1 bg-gradient-to-r from-cyan-600 to-rose-600 rounded-xl blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>
          </button>
        </form>

        <div className="grid grid-cols-2 gap-4 text-[10px] text-slate-600 mt-8 uppercase tracking-widest">
          <div className="p-2 border border-white/5 rounded-lg text-cyan-400/40 border-cyan-400/10">3 Classic Levels</div>
          <div className="p-2 border border-white/5 rounded-lg text-rose-400/40 border-rose-400/10">Power Ups</div>
        </div>
      </div>

      {/* Footer Credits */}
      <div className="mt-12 text-slate-500 text-sm tracking-wider font-medium relative z-10">
        패션산업학과 202100385 고영우
      </div>
      
      {/* Decorative background elements */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl"></div>
      <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-rose-500/10 rounded-full blur-3xl"></div>
    </div>
  );
}
