// app/game/page.tsx
import BreakoutGame from '@/components/BreakoutGame';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'INU 벽돌깨기 | Arcade Action',
  description: '인천대학교 마스코트 횃불이와 함께하는 프리미엄 벽돌깨기 게임',
};

export default function GamePage() {
  return (
    <main className="min-h-screen bg-black overflow-hidden">
      <BreakoutGame />
    </main>
  );
}
