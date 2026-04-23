"use client";

import React, { useEffect, useRef, useState, useCallback } from 'react';

// === TYPES ===
interface GameObject {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Ball {
  x: number;
  y: number;
  dx: number;
  dy: number;
  radius: number;
  speed: number;
  isPiercing: boolean;
}

interface Brick extends GameObject {
  durability: number;
  maxDurability: number;
  active: boolean;
  color: string;
  item?: PowerUpType;
}

type GameState = 'START' | 'PLAYING' | 'PAUSED' | 'GAMEOVER' | 'LEVEL_CLEAR';

interface Particle {
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: string;
  alpha: number;
  decay: number;
}

// === CONSTANTS ===
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const PADDLE_HEIGHT = 15;
const INITIAL_PADDLE_WIDTH = 120;
const BALL_RADIUS = 8;
const BRICK_ROWS = 5;
const BRICK_COLS = 8;
const BRICK_PADDING = 12;
const BRICK_OFFSET_TOP = 60;
const BRICK_OFFSET_LEFT = 40;

const BRICK_COLORS = [
  '#ffadad', // Light Red (Index 0)
  '#ffd6a5', // Light Orange
  '#fdffb6', // Light Yellow
  '#caffbf', // Light Green
  '#9bf6ff', // Light Blue
  '#a0c4ff', // Light Blue/Purple
  '#bdb2ff', // Light Purple
];

const COLORS = {
  background: '#0a0a0f',
  paddle: '#00f2ff',
  ball: '#fff',
  text: '#fff',
  overlay: 'rgba(0, 0, 0, 0.8)',
};

const BreakoutGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>('START');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [redBricksRemoved, setRedBricksRemoved] = useState(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [finishTime, setFinishTime] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<{user: string, time: number}[]>([]);

  // Refs for values that change frequently and shouldn't trigger re-renders
  const gameStateRef = useRef<GameState>('START');
  const countdownRef = useRef<number | null>(null);
  const paddleRef = useRef({ x: (CANVAS_WIDTH - INITIAL_PADDLE_WIDTH) / 2, width: INITIAL_PADDLE_WIDTH });
  const ballsRef = useRef<Ball[]>([]);
  const bricksRef = useRef<Brick[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const requestRef = useRef<number>(null);
  const keysRef = useRef<{ [key: string]: boolean }>({});
  const bgmRef = useRef<HTMLAudioElement | null>(null);
  const isCompleteRef = useRef<boolean>(false);

  // === INITIALIZATION ===

  const initBricks = useCallback((currentLevel: number) => {
    const bricks: Brick[] = [];
    const brickWidth = (CANVAS_WIDTH - (BRICK_OFFSET_LEFT * 2) - (BRICK_COLS - 1) * BRICK_PADDING) / BRICK_COLS;
    const brickHeight = 25;

    for (let c = 0; c < BRICK_COLS; c++) {
      for (let r = 0; r < BRICK_ROWS; r++) {
        const durability = 1; 
        
        // 30% chance for Light Red (#ffadad)
        const isRed = Math.random() < 0.3;
        let color = '';
        if (isRed) {
          color = BRICK_COLORS[0];
        } else {
          // Other colors (Index 1 to end)
          color = BRICK_COLORS[Math.floor(Math.random() * (BRICK_COLORS.length - 1)) + 1];
        }

        bricks.push({
          x: c * (brickWidth + BRICK_PADDING) + BRICK_OFFSET_LEFT,
          y: r * (brickHeight + BRICK_PADDING) + BRICK_OFFSET_TOP,
          width: brickWidth,
          height: brickHeight,
          durability,
          maxDurability: durability,
          active: true,
          color
        });
      }
    }
    bricksRef.current = bricks;
  }, []);

  const createBall = (x: number, y: number, speed: number, angle?: number): Ball => {
    // Random angle between 45 and 135 degrees (converted to radians)
    const launchAngle = angle ?? (Math.random() * (Math.PI / 2) + Math.PI / 4);
    return {
      x,
      y,
      dx: Math.cos(launchAngle) * speed,
      dy: -Math.sin(launchAngle) * speed,
      radius: BALL_RADIUS,
      speed,
      isPiercing: false
    };
  };

  const playHitSound = () => {
    if (typeof window === 'undefined') return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
      oscillator.frequency.exponentialRampToValueAtTime(110, audioCtx.currentTime + 0.1);

      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.1);
    } catch (e) {
      console.error('Audio error:', e);
    }
  };

  const startCountdown = useCallback(() => {
    countdownRef.current = 3;
    setCountdown(3);
    const timer = setInterval(() => {
      if (countdownRef.current !== null) {
        countdownRef.current -= 1;
        if (countdownRef.current <= 0) {
          clearInterval(timer);
          countdownRef.current = null;
          setCountdown(null);
          setStartTime(Date.now()); // Start timing
        } else {
          setCountdown(countdownRef.current);
        }
      }
    }, 1000);
  }, []);

  const resetGame = useCallback(() => {
    setScore(0);
    setLives(3);
    setLevel(1);
    setRedBricksRemoved(0);
    setStartTime(null);
    setFinishTime(null);
    setLeaderboard([]);
    isCompleteRef.current = false;
    paddleRef.current = { x: (CANVAS_WIDTH - INITIAL_PADDLE_WIDTH) / 2, width: INITIAL_PADDLE_WIDTH };
    ballsRef.current = [createBall(CANVAS_WIDTH / 2, CANVAS_HEIGHT - 40, 4 + 1)]; // level 1 speed
    particlesRef.current = [];
    initBricks(1);
    
    // BGM Control
    if (bgmRef.current) {
      bgmRef.current.currentTime = 0;
      bgmRef.current.play().catch(e => console.log("BGM play failed:", e));
    }

    // Start countdown
    startCountdown();
  }, [initBricks, startCountdown]);

  const nextLevel = useCallback(() => {
    const nextLvl = level + 1;
    setLevel(nextLvl);
    setActivePowerUps([]);
    paddleRef.current.width = INITIAL_PADDLE_WIDTH;
    ballsRef.current = [createBall(CANVAS_WIDTH / 2, CANVAS_HEIGHT - 40, 4 + nextLvl)];
    itemsRef.current = [];
    initBricks(nextLvl);
    setGameState('LEVEL_CLEAR');
    gameStateRef.current = 'LEVEL_CLEAR';
  }, [level, initBricks]);

  // === GAME LOGIC ===

  const update = () => {
    // Particles update (Always run even when paused/level clear)
    particlesRef.current.forEach((p, i) => {
      p.x += p.dx;
      p.y += p.dy;
      p.alpha -= p.decay;
      if (p.alpha <= 0) particlesRef.current.splice(i, 1);
    });

    if (gameStateRef.current !== 'PLAYING' || countdownRef.current !== null) return;

    // 1. Paddle movement
    const paddleSpeed = 8;
    if (keysRef.current['ArrowLeft'] && paddleRef.current.x > 0) {
      paddleRef.current.x -= paddleSpeed;
    }
    if (keysRef.current['ArrowRight'] && paddleRef.current.x < CANVAS_WIDTH - paddleRef.current.width) {
      paddleRef.current.x += paddleSpeed;
    }

    // 2. Ball movement and collisions
    ballsRef.current.forEach((ball, bIndex) => {
      ball.x += ball.dx;
      ball.y += ball.dy;

      // Wall collision (Left/Right)
      if (ball.x + ball.radius > CANVAS_WIDTH || ball.x - ball.radius < 0) {
        ball.dx = -ball.dx;
      }
      // Wall collision (Top)
      if (ball.y - ball.radius < 0) {
        ball.dy = -ball.dy;
      }

      // Ball and Paddle collision
      if (
        ball.y + ball.radius > CANVAS_HEIGHT - PADDLE_HEIGHT - 10 &&
        ball.y - ball.radius < CANVAS_HEIGHT - 10 &&
        ball.x > paddleRef.current.x &&
        ball.x < paddleRef.current.x + paddleRef.current.width
      ) {
        // Change angle based on hit position
        const hitPos = (ball.x - (paddleRef.current.x + paddleRef.current.width / 2)) / (paddleRef.current.width / 2);
        const angle = hitPos * (Math.PI / 3); // Max 60 degrees shift
        const speed = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy);
        
        ball.dy = -Math.abs(Math.cos(angle) * speed);
        ball.dx = Math.sin(angle) * speed;
        ball.y = CANVAS_HEIGHT - PADDLE_HEIGHT - 10 - ball.radius; // Prevent sticking
      }

      // Ball and Bricks collision
      bricksRef.current.forEach((brick) => {
        if (!brick.active) return;

        if (
          ball.x + ball.radius > brick.x &&
          ball.x - ball.radius < brick.x + brick.width &&
          ball.y + ball.radius > brick.y &&
          ball.y - ball.radius < brick.y + brick.height
        ) {
          if (!ball.isPiercing) {
            // Determine collision side for reflection
            const overlapX = Math.min(ball.x + ball.radius - brick.x, brick.x + brick.width - (ball.x - ball.radius));
            const overlapY = Math.min(ball.y + ball.radius - brick.y, brick.y + brick.height - (ball.y - ball.radius));

            if (overlapX < overlapY) {
              ball.dx = -ball.dx;
            } else {
              ball.dy = -ball.dy;
            }
          }

          brick.durability -= 1;
          setScore(prev => prev + (brick.maxDurability - brick.durability) * 10);
          playHitSound();

          if (brick.durability <= 0) {
            brick.active = false;
            
            if (brick.color === BRICK_COLORS[0]) {
              setRedBricksRemoved(prev => {
                const next = prev + 1;
                if (next >= 3 && !isCompleteRef.current) {
                  isCompleteRef.current = true;
                  setGameState('LEVEL_CLEAR');
                  gameStateRef.current = 'LEVEL_CLEAR';
                  handleGameComplete();
                }
                return next;
              });
            }
          }
        }
      });

      // Ball out of bounds (Bottom)
      if (ball.y + ball.radius > CANVAS_HEIGHT) {
        ballsRef.current.splice(bIndex, 1);
      }
    });

    // Check if no balls left
    if (ballsRef.current.length === 0) {
      setLives(prev => {
        const newLives = prev - 1;
        if (newLives <= 0) {
          setGameState('GAMEOVER');
          gameStateRef.current = 'GAMEOVER';
        } else {
          // Respawn ball
          ballsRef.current = [createBall(CANVAS_WIDTH / 2, CANVAS_HEIGHT - 40, 4 + level)];
        }
        return newLives;
      });
    }

    // Check level clear
    if (bricksRef.current.every(b => !b.active)) {
      nextLevel();
    }

  };

  const handleGameComplete = async () => {
    createFirework();
    if (!startTime) return;

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    setFinishTime(duration);

    const playerName = localStorage.getItem('breakout_player_name') || 'UNKNOWN';
    
    // REPLACE WITH YOUR GOOGLE APPS SCRIPT WEB APP URL
    const SCRIPT_URL = process.env.NEXT_PUBLIC_APPS_SCRIPT_URL; 

    if (SCRIPT_URL) {
      try {
        // Send record
        await fetch(`${SCRIPT_URL}?user=${encodeURIComponent(playerName)}&time=${duration}`, {
          method: 'GET',
          mode: 'no-cors'
        });
        console.log('Record saved to Google Sheets');

        // Fetch all records to calculate Top 3 (requires Apps Script to return data)
        // Since Apps Script needs refinement to return data, I'll implement a robust fetch here.
        const response = await fetch(`${SCRIPT_URL}?type=getTop3`);
        const data = await response.json();
        if (data && data.records) {
          setLeaderboard(data.records.slice(0, 3));
        }
      } catch (e) {
        console.error('Failed to save or fetch records:', e);
      }
    }
  };

  const createFirework = () => {
    const colors = ['#ff0055', '#00f2ff', '#00ff66', '#ffcc00', '#ff00ff', '#ffffff'];
    
    // Create multiple bursts
    const bursts = [
      { x: CANVAS_WIDTH / 4, y: CANVAS_HEIGHT / 2 },
      { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 3 },
      { x: CANVAS_WIDTH * 3/4, y: CANVAS_HEIGHT / 2 }
    ];

    bursts.forEach(burst => {
      for (let i = 0; i < 60; i++) {
        particlesRef.current.push({
          x: burst.x,
          y: burst.y,
          dx: (Math.random() - 0.5) * 12,
          dy: (Math.random() - 0.5) * 12,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          decay: Math.random() * 0.015 + 0.005
        });
      }
    });
  };


  // === RENDERING ===

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw Grid (Optional decorative effect)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < CANVAS_WIDTH; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y < CANVAS_HEIGHT; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    // Draw Paddle
    ctx.fillStyle = COLORS.paddle;
    ctx.shadowBlur = 10;
    ctx.shadowColor = COLORS.paddle;
    ctx.fillRect(paddleRef.current.x, CANVAS_HEIGHT - PADDLE_HEIGHT - 10, paddleRef.current.width, PADDLE_HEIGHT);
    ctx.shadowBlur = 0;

    // Draw Balls
    ballsRef.current.forEach(ball => {
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = ball.isPiercing ? '#ff00ff' : COLORS.ball;
      ctx.shadowBlur = ball.isPiercing ? 15 : 5;
      ctx.shadowColor = ball.isPiercing ? '#ff00ff' : '#fff';
      ctx.fill();
      ctx.closePath();
      ctx.shadowBlur = 0;
    });

    // Draw Bricks
    bricksRef.current.forEach(brick => {
      if (!brick.active) return;
      
      ctx.fillStyle = brick.color;
      ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
      
      // Bevel effect
      ctx.strokeStyle = 'rgba(0,0,0,0.15)';
      ctx.strokeRect(brick.x, brick.y, brick.width, brick.height);
    });


    // Draw Particles
    particlesRef.current.forEach(p => {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 5;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    // Overlays
    if (gameStateRef.current === 'START') {
      ctx.fillStyle = COLORS.overlay;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 48px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText('INU 벽돌깨기', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
      ctx.font = '24px Courier New';
      ctx.fillText('CLICK TO START', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 40);
    }

    if (gameStateRef.current === 'PAUSED') {
      ctx.fillStyle = COLORS.overlay;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 48px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
    }

    if (gameStateRef.current === 'GAMEOVER') {
      ctx.fillStyle = COLORS.overlay;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = '#ff0055';
      ctx.font = 'bold 48px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText('게임 미션 실패', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
      ctx.fillStyle = '#fff';
      ctx.font = '24px Courier New';
      ctx.fillText(`SCORE: ${score}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);
      ctx.fillText('CLICK TO RESTART', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 70);
    }

    if (countdown !== null) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 120px Courier New';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(countdown.toString(), CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
      ctx.textBaseline = 'alphabetic';
    }

    if (gameStateRef.current === 'LEVEL_CLEAR') {
      ctx.fillStyle = COLORS.overlay;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = '#00ff66';
      ctx.font = 'bold 48px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText('MISSION CLEAR!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
      
      if (finishTime) {
        ctx.fillStyle = '#fff';
        ctx.font = '24px Courier New';
        ctx.fillText(`YOUR TIME: ${finishTime}s`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);
      }

      // Leaderboard Top 3
      if (leaderboard.length > 0) {
        ctx.fillStyle = '#ffcc00';
        ctx.font = 'bold 20px Courier New';
        ctx.fillText('🏆 TOP 3 LEADERBOARD 🏆', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 80);
        
        ctx.font = '16px Courier New';
        ctx.fillStyle = '#fff';
        leaderboard.forEach((record, index) => {
          ctx.fillText(
            `${index + 1}. ${record.user}: ${record.time}s`,
            CANVAS_WIDTH / 2,
            CANVAS_HEIGHT / 2 + 110 + (index * 25)
          );
        });
      }
    }
  }, [score, countdown, level, lives, gameState, finishTime, leaderboard]);

  // === EVENT HANDLERS ===

  const handleCanvasClick = () => {
    if (gameStateRef.current === 'START' || gameStateRef.current === 'GAMEOVER') {
      resetGame();
      setGameState('PLAYING');
      gameStateRef.current = 'PLAYING';
      if (bgmRef.current) bgmRef.current.play().catch(() => {});
    } else if (gameStateRef.current === 'LEVEL_CLEAR') {
      setGameState('PLAYING');
      gameStateRef.current = 'PLAYING';
    }
  };

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    keysRef.current[e.key] = true;
    if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
      if (gameStateRef.current === 'PLAYING') {
        setGameState('PAUSED');
        gameStateRef.current = 'PAUSED';
        if (bgmRef.current) bgmRef.current.pause();
      } else if (gameStateRef.current === 'PAUSED') {
        setGameState('PLAYING');
        gameStateRef.current = 'PLAYING';
        if (bgmRef.current) bgmRef.current.play().catch(() => {});
      }
    }
  }, []);

  const handleKeyUp = useCallback((e: KeyboardEvent) => {
    keysRef.current[e.key] = false;
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent | MouseEvent) => {
    // Disabled mouse control for PC as requested (Use keyboard)
    return;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent | TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Support multi-touch but only use the first one
    const touch = 'touches' in e ? (e as any).touches[0] : (e as any).changedTouches[0];
    const rect = canvas.getBoundingClientRect();
    
    // Handle scaling between real display size and internal canvas coordinate space (800x600)
    const scaleX = CANVAS_WIDTH / rect.width;
    const touchX = (touch.clientX - rect.left) * scaleX;
    
    let newX = touchX - paddleRef.current.width / 2;
    if (newX < 0) newX = 0;
    if (newX > CANVAS_WIDTH - paddleRef.current.width) newX = CANVAS_WIDTH - paddleRef.current.width;
    
    paddleRef.current.x = newX;

    // Prevent scrolling while playing
    if (gameStateRef.current === 'PLAYING') {
      if (e.cancelable) e.preventDefault();
    }
  }, []);

  // === EFFECTS ===

  useEffect(() => {
    const savedHighScore = localStorage.getItem('breakout_highscore');
    if (savedHighScore) setHighScore(parseInt(savedHighScore));

    // Initialize BGM
    const bgm = new Audio('/bgm.mp3');
    bgm.loop = true;
    bgm.volume = 0.15;
    bgmRef.current = bgm;

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (bgmRef.current) {
        bgmRef.current.pause();
        bgmRef.current = null;
      }
    };
  }, [handleKeyDown, handleKeyUp]);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('breakout_highscore', score.toString());
    }
  }, [score, highScore]);

  useEffect(() => {
    const gameLoop = () => {
      update();
      draw();
      requestRef.current = requestAnimationFrame(gameLoop);
    };

    requestRef.current = requestAnimationFrame(gameLoop);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [draw]);

  const [playerName, setPlayerName] = useState('PLAYER');

  useEffect(() => {
    const savedName = localStorage.getItem('breakout_player_name');
    if (savedName) setPlayerName(savedName);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 p-2 sm:p-4 font-mono relative overflow-x-hidden">
      {/* EXIT BUTTON - TOP RIGHT */}
      <div className="w-full max-w-[800px] flex justify-end mb-2">
        <button 
          onClick={() => window.location.href = '/'}
          className="px-4 py-1.5 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 text-rose-500 rounded-md text-[10px] uppercase tracking-widest transition-all"
        >
          게임 종료
        </button>
      </div>

      {/* HUD */}
      <div className="w-full max-w-[800px] flex justify-between items-end mb-4 text-white uppercase tracking-wider text-[10px] sm:text-xs">
        <div>
          <div className="text-xs opacity-60">High Score</div>
          <div className="text-lg sm:text-2xl font-bold text-yellow-400">{highScore.toLocaleString()}</div>
        </div>
        <div className="text-center">
          <div className="text-[10px] opacity-60">Player: {playerName}</div>
          <div className="text-xl sm:text-3xl font-bold text-cyan-400">{score.toLocaleString()}</div>
        </div>
        <div className="text-right">
          <div className="text-[10px] sm:text-xs opacity-60">Lvl {level} | Lives</div>
          <div className="text-lg sm:text-2xl font-bold flex gap-1 justify-end">
            {[...Array(3)].map((_, i) => (
              <span key={i} className={i < lives ? "text-rose-500" : "text-slate-800"}>♥</span>
            ))}
          </div>
        </div>
      </div>

      {/* CANVAS CONTAINER */}
      <div className="relative w-full max-w-[800px] aspect-[4/3] border-4 border-slate-800 rounded-lg overflow-hidden shadow-[0_0_50px_rgba(0,242,255,0.1)]">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onClick={handleCanvasClick}
          onMouseMove={handleMouseMove}
          onTouchMove={handleTouchMove}
          className="w-full h-full cursor-none bg-black"
        />
        
        {/* HUD Overlay for Red Bricks */}
        <div className="absolute top-2 right-2 sm:top-4 sm:right-4 bg-rose-500/20 backdrop-blur-md px-2 py-0.5 sm:px-3 sm:py-1 rounded text-[8px] sm:text-[10px] text-white border border-rose-500/30">
          RED BRICKS: {redBricksRemoved}/3
        </div>
      </div>

      {/* GAME CONTROLS */}
      <div className="mt-4 sm:mt-6 flex gap-2 sm:gap-4 flex-wrap justify-center">
        {gameState === 'PLAYING' ? (
          <button 
            onClick={() => { setGameState('PAUSED'); gameStateRef.current = 'PAUSED'; if (bgmRef.current) bgmRef.current.pause(); }}
            className="px-4 py-2 sm:px-6 sm:py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-[10px] sm:text-xs uppercase tracking-widest transition-colors"
          >
            STOP
          </button>
        ) : gameState === 'PAUSED' ? (
          <button 
            onClick={() => { setGameState('PLAYING'); gameStateRef.current = 'PLAYING'; if (bgmRef.current) bgmRef.current.play().catch(() => {}); }}
            className="px-4 py-2 sm:px-6 sm:py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-[10px] sm:text-xs uppercase tracking-widest transition-colors"
          >
            RESUME
          </button>
        ) : null}

        <button 
          onClick={() => window.location.href = '/'}
          className="px-4 py-2 sm:px-6 sm:py-2 bg-slate-800 border border-white/10 hover:bg-slate-700 text-white rounded-lg text-[10px] sm:text-xs uppercase tracking-widest transition-colors"
        >
          다시 시작
        </button>
      </div>

      <div className="mt-6 sm:mt-8 text-slate-500 text-[10px] sm:text-sm max-w-md text-center">
        <p className="hidden sm:block">[MOUSE / ARROWS] MOVE PADDLE</p>
        <p className="sm:hidden">[SWIPE] MOVE PADDLE TO LEFT/RIGHT</p>
        <p>[SPACE / P] PAUSE GAME</p>
      </div>
    </div>
  );
};

export default BreakoutGame;
