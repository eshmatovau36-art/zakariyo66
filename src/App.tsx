/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Play, RotateCcw, Zap, Shield, ChevronLeft, ChevronRight } from 'lucide-react';

// --- Constants ---
const LANE_COUNT = 3;
const LANE_WIDTH = 120;
const CAR_WIDTH = 60;
const CAR_HEIGHT = 100;
const INITIAL_SPEED = 8;
const SPEED_INCREMENT = 0.001;
const OBSTACLE_SPAWN_CHANCE = 0.02;

type GameState = 'MENU' | 'PLAYING' | 'GAMEOVER';

interface Obstacle {
  id: number;
  lane: number;
  y: number;
  type: 'CAR' | 'BARRIER';
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [lane, setLane] = useState(1); // 0, 1, 2
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(null);
  const speedRef = useRef(INITIAL_SPEED);
  const obstaclesRef = useRef<Obstacle[]>([]);
  const lastObstacleY = useRef(0);
  const scoreRef = useRef(0);

  // Load high score
  useEffect(() => {
    const saved = localStorage.getItem('cyber-drift-highscore');
    if (saved) setHighScore(parseInt(saved));
  }, []);

  // Handle Input
  const moveLeft = useCallback(() => {
    setLane(prev => Math.max(0, prev - 1));
  }, []);

  const moveRight = useCallback(() => {
    setLane(prev => Math.min(LANE_COUNT - 1, prev + 1));
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') return;
      if (e.key === 'ArrowLeft' || e.key === 'a') moveLeft();
      if (e.key === 'ArrowRight' || e.key === 'd') moveRight();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, moveLeft, moveRight]);

  const startGame = () => {
    setGameState('PLAYING');
    setScore(0);
    scoreRef.current = 0;
    speedRef.current = INITIAL_SPEED;
    obstaclesRef.current = [];
    setLane(1);
  };

  const gameOver = () => {
    setGameState('GAMEOVER');
    if (scoreRef.current > highScore) {
      setHighScore(scoreRef.current);
      localStorage.setItem('cyber-drift-highscore', scoreRef.current.toString());
    }
  };

  // Game Loop
  const update = useCallback(() => {
    if (gameState !== 'PLAYING') return;

    // Increase speed
    speedRef.current += SPEED_INCREMENT;
    
    // Update score
    scoreRef.current += Math.floor(speedRef.current / 5);
    setScore(scoreRef.current);

    // Update obstacles
    obstaclesRef.current = obstaclesRef.current.map(obs => ({
      ...obs,
      y: obs.y + speedRef.current
    })).filter(obs => obs.y < window.innerHeight + 200);

    // Spawn obstacles
    if (Math.random() < OBSTACLE_SPAWN_CHANCE && (obstaclesRef.current.length === 0 || obstaclesRef.current[obstaclesRef.current.length - 1].y > 300)) {
      const newLane = Math.floor(Math.random() * LANE_COUNT);
      obstaclesRef.current.push({
        id: Date.now(),
        lane: newLane,
        y: -200,
        type: Math.random() > 0.8 ? 'BARRIER' : 'CAR'
      });
    }

    // Collision Detection
    const playerX = (window.innerWidth / 2) - (LANE_WIDTH * 1.5) + (lane * LANE_WIDTH) + (LANE_WIDTH / 2) - (CAR_WIDTH / 2);
    const playerY = window.innerHeight - 150;

    for (const obs of obstaclesRef.current) {
      const obsX = (window.innerWidth / 2) - (LANE_WIDTH * 1.5) + (obs.lane * LANE_WIDTH) + (LANE_WIDTH / 2) - (CAR_WIDTH / 2);
      const obsY = obs.y;

      if (
        playerX < obsX + CAR_WIDTH &&
        playerX + CAR_WIDTH > obsX &&
        playerY < obsY + CAR_HEIGHT &&
        playerY + CAR_HEIGHT > obsY
      ) {
        gameOver();
        return;
      }
    }

    // Render
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Road
    const centerX = canvas.width / 2;
    const roadWidth = LANE_WIDTH * LANE_COUNT;
    
    // Perspective Grid
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    
    // Horizontal lines (moving)
    const gridOffset = (Date.now() / 10 * (speedRef.current / 5)) % 40;
    for (let y = gridOffset; y < canvas.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Vertical lines
    for (let x = 0; x <= canvas.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }

    // Road boundaries
    ctx.strokeStyle = '#00ffff';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#00ffff';
    
    ctx.beginPath();
    ctx.moveTo(centerX - roadWidth / 2, 0);
    ctx.lineTo(centerX - roadWidth / 2, canvas.height);
    ctx.moveTo(centerX + roadWidth / 2, 0);
    ctx.lineTo(centerX + roadWidth / 2, canvas.height);
    ctx.stroke();
    
    // Lane dividers
    ctx.setLineDash([20, 20]);
    ctx.lineWidth = 1;
    for (let i = 1; i < LANE_COUNT; i++) {
      ctx.beginPath();
      ctx.moveTo(centerX - roadWidth / 2 + i * LANE_WIDTH, 0);
      ctx.lineTo(centerX - roadWidth / 2 + i * LANE_WIDTH, canvas.height);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;

    // Draw Obstacles
    obstaclesRef.current.forEach(obs => {
      const x = centerX - roadWidth / 2 + obs.lane * LANE_WIDTH + (LANE_WIDTH - CAR_WIDTH) / 2;
      
      // Obstacle Glow
      ctx.shadowBlur = 20;
      ctx.shadowColor = obs.type === 'CAR' ? '#ff00ff' : '#ff0000';
      ctx.fillStyle = obs.type === 'CAR' ? '#ff00ff' : '#ff0000';
      
      // Draw Obstacle Shape
      ctx.beginPath();
      ctx.roundRect(x, obs.y, CAR_WIDTH, CAR_HEIGHT, 10);
      ctx.fill();
      
      // Detail
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fillRect(x + 10, obs.y + 10, CAR_WIDTH - 20, 20);
      ctx.fillRect(x + 10, obs.y + CAR_HEIGHT - 30, CAR_WIDTH - 20, 20);
    });

    // Draw Player
    const pX = centerX - roadWidth / 2 + lane * LANE_WIDTH + (LANE_WIDTH - CAR_WIDTH) / 2;
    const pY = canvas.height - 150;

    ctx.shadowBlur = 25;
    ctx.shadowColor = '#00ffff';
    ctx.fillStyle = '#00ffff';
    
    // Car Body
    ctx.beginPath();
    ctx.roundRect(pX, pY, CAR_WIDTH, CAR_HEIGHT, 12);
    ctx.fill();
    
    // Windshield
    ctx.fillStyle = '#050505';
    ctx.beginPath();
    ctx.roundRect(pX + 8, pY + 15, CAR_WIDTH - 16, 30, 5);
    ctx.fill();
    
    // Headlights
    ctx.fillStyle = '#fff';
    ctx.shadowBlur = 10;
    ctx.fillRect(pX + 5, pY + 5, 10, 5);
    ctx.fillRect(pX + CAR_WIDTH - 15, pY + 5, 10, 5);

    requestRef.current = requestAnimationFrame(update);
  }, [gameState, lane, gameOver]);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      requestRef.current = requestAnimationFrame(update);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState, update]);

  // Resize handler
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="relative w-full h-screen bg-[#050505] overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
      />

      {/* HUD */}
      {gameState === 'PLAYING' && (
        <div className="absolute top-4 sm:top-8 left-4 sm:left-8 right-4 sm:right-8 flex justify-between items-start pointer-events-none">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-cyan-400/60 font-mono">Distance</span>
            <span className="text-2xl sm:text-4xl font-bold neon-text font-mono">{score.toLocaleString()}m</span>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-cyan-400/60 font-mono">Best</span>
            <span className="text-lg sm:text-xl font-medium text-white/80 font-mono">{highScore.toLocaleString()}m</span>
          </div>
        </div>
      )}

      {/* Touch Controls */}
      {gameState === 'PLAYING' && (
        <div className="absolute inset-0 flex">
          <div 
            className="w-1/2 h-full active:bg-cyan-500/5 transition-colors cursor-pointer"
            onClick={moveLeft}
          />
          <div 
            className="w-1/2 h-full active:bg-cyan-500/5 transition-colors cursor-pointer"
            onClick={moveRight}
          />
        </div>
      )}

      {/* Overlays */}
      <AnimatePresence>
        {gameState === 'MENU' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-center px-6 max-w-full"
            >
              <h1 className="text-5xl sm:text-7xl md:text-8xl lg:text-9xl font-bold tracking-tighter italic neon-text mb-4 leading-none">
                CYBER<br />DRIFT
              </h1>
              <p className="text-cyan-400/60 tracking-[0.3em] uppercase text-sm mb-12 font-mono">
                Neon Velocity Protocol v2.0
              </p>
              
              <button
                onClick={startGame}
                className="neon-button px-12 py-4 text-xl font-bold uppercase tracking-[0.2em] flex items-center gap-4 mx-auto group"
              >
                <Play className="w-6 h-6 fill-current group-hover:scale-110 transition-transform" />
                Start Engine
              </button>

              <div className="mt-16 grid grid-cols-3 gap-8 max-w-md mx-auto opacity-40">
                <div className="flex flex-col items-center gap-2">
                  <div className="p-3 border border-cyan-500/30 rounded-lg">
                    <ChevronLeft className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] uppercase font-mono">Left</span>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <div className="p-3 border border-cyan-500/30 rounded-lg">
                    <ChevronRight className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] uppercase font-mono">Right</span>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <div className="p-3 border border-cyan-500/30 rounded-lg">
                    <Zap className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] uppercase font-mono">Speed</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}

        {gameState === 'GAMEOVER' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-red-950/90 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center p-8 sm:p-12 neon-border bg-black/40 rounded-3xl max-w-[90%] sm:max-w-sm w-full mx-4"
            >
              <h2 className="text-3xl sm:text-5xl font-bold text-red-500 mb-2 italic tracking-tight">SYSTEM CRASH</h2>
              <p className="text-red-400/40 uppercase tracking-widest text-xs mb-8 font-mono">Connection Terminated</p>
              
              <div className="space-y-6 mb-10">
                <div className="flex justify-between items-center border-b border-red-500/20 pb-4">
                  <span className="text-red-400/60 uppercase text-xs font-mono">Distance</span>
                  <span className="text-3xl font-bold font-mono">{score.toLocaleString()}m</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-red-400/60 uppercase text-xs font-mono">Best Record</span>
                  <span className="text-xl font-medium font-mono">{highScore.toLocaleString()}m</span>
                </div>
              </div>

              <button
                onClick={startGame}
                className="w-full py-4 bg-red-500 text-black font-black uppercase tracking-[0.2em] flex items-center justify-center gap-3 hover:bg-red-400 transition-colors rounded-xl mb-4"
              >
                <RotateCcw className="w-5 h-5" />
                Reboot System
              </button>
              
              <button
                onClick={() => setGameState('MENU')}
                className="w-full py-4 border border-red-500/30 text-red-500 font-bold uppercase tracking-[0.2em] hover:bg-red-500/10 transition-colors rounded-xl"
              >
                Exit to Terminal
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Decorative Scanlines */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%]" />
    </div>
  );
}
