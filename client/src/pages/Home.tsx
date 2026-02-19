import React from 'react';
import { useGameStore } from '@/store/gameStore';
import { PhaserGame } from '@/components/game/PhaserGame';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, Play, Shield, Zap, Skull, Clock, Trophy, ChevronRight, Sword, Heart, Crosshair, Wind } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

export default function Home() {
  const { 
    currentScreen, setScreen, characters, selectedCharacter, selectCharacter, currency, 
    level, xp, xpToNextLevel, resetRun, addCurrency 
  } = useGameStore();

  const handleStartRun = () => {
    resetRun();
  };

  const handleUpgradeSelect = () => {
    setScreen('game'); 
  };

  const handleBastionUpgrade = () => {
    if (currency.aether >= 500) {
      addCurrency('aether', -500);
      toast({
        title: "Upgrade Successful",
        description: "Chrono Core upgraded to Level 4. Stats increased.",
        className: "bg-primary border-primary text-primary-foreground",
      });
    } else {
      toast({
        title: "Insufficient Aether",
        description: "You need 500 Aether for this upgrade.",
        variant: "destructive",
      });
    }
  };

  const triggerDash = () => {
    window.dispatchEvent(new Event('game-action-dash'));
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black font-sans text-foreground select-none touch-none">
      
      {/* Background for Menu Scenes */}
      {currentScreen !== 'game' && currentScreen !== 'upgrade' && (
        <div className="absolute inset-0 z-0">
          <img 
            src="/assets/backgrounds/void-ruins.png" 
            alt="Background" 
            className="w-full h-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent" />
        </div>
      )}

      {/* Main Game Container */}
      {(currentScreen === 'game' || currentScreen === 'upgrade' || currentScreen === 'results') && <PhaserGame />}

      {/* UI Overlays */}
      <div className="relative z-10 w-full h-full flex flex-col pointer-events-none">
        
        {/* Top Bar (Visible on menu screens) */}
        {(currentScreen === 'menu' || currentScreen === 'loadout' || currentScreen === 'bastion') && (
           <header className="p-6 flex justify-between items-center pointer-events-auto">
             <div className="flex items-center gap-2">
                <img src="/assets/icons/app-icon.png" className="w-10 h-10 rounded-lg shadow-lg border border-primary/20" />
                <h1 className="text-2xl font-display font-bold tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary hidden md:block">
                  AETHERIA
                </h1>
             </div>
             <div className="flex items-center gap-4">
                <Badge variant="outline" className="bg-background/50 backdrop-blur border-primary/30 text-primary gap-2 px-3 py-1">
                  <Zap size={14} /> {currency.aether}
                </Badge>
                <Badge variant="outline" className="bg-background/50 backdrop-blur border-secondary/30 text-secondary gap-2 px-3 py-1">
                  <Trophy size={14} /> {currency.shards}
                </Badge>
                <Button variant="ghost" size="icon" className="hover:bg-white/5 rounded-full">
                  <Settings size={20} className="text-muted-foreground" />
                </Button>
             </div>
           </header>
        )}

        {/* Content Area */}
        <main className="flex-1 flex flex-col items-center justify-center p-6 pointer-events-auto">
          <AnimatePresence mode="wait">
            
            {/* MAIN MENU */}
            {currentScreen === 'menu' && (
              <motion.div 
                key="menu"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="flex flex-col items-center gap-8 max-w-md w-full"
              >
                <div className="text-center space-y-2">
                  <h2 className="text-4xl md:text-6xl font-display font-bold text-white text-shadow-glow tracking-tighter">AETHERIA</h2>
                  <p className="text-muted-foreground font-ui tracking-[0.5em] uppercase text-xs md:text-sm">Echoes of the Void</p>
                </div>

                <div className="flex flex-col gap-4 w-full px-4">
                  <Button 
                    size="lg" 
                    className="w-full h-16 text-lg font-bold tracking-widest bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_20px_rgba(45,212,191,0.3)] border border-primary/50 transition-all hover:scale-[1.02]"
                    onClick={() => setScreen('loadout')}
                  >
                    <Play className="mr-2 fill-current" /> ENTER THE VOID
                  </Button>
                  
                  <Button 
                    variant="secondary" 
                    size="lg" 
                    className="w-full h-14 bg-secondary/10 hover:bg-secondary/20 text-secondary border border-secondary/30 backdrop-blur-sm"
                    onClick={() => setScreen('bastion')}
                  >
                    <Shield className="mr-2" /> BASTION UPGRADES
                  </Button>
                </div>
                
                <p className="text-xs text-muted-foreground/50 mt-8">
                  Use WASD or Touch to Move • Space or Dash Button to Dodge
                </p>
              </motion.div>
            )}

            {/* LOADOUT SCREEN */}
            {currentScreen === 'loadout' && (
              <motion.div 
                key="loadout"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-8 h-full items-center overflow-y-auto"
              >
                {/* Character List */}
                <div className="space-y-4 lg:pr-8">
                  <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" size="icon" onClick={() => setScreen('menu')}>
                      <ChevronRight className="rotate-180" />
                    </Button>
                    <h2 className="text-2xl font-display text-white">SELECT VESSEL</h2>
                  </div>
                  
                  <div className="grid gap-4">
                    {characters.map((char) => (
                      <div 
                        key={char.id}
                        onClick={() => selectCharacter(char.id)}
                        className={`
                          cursor-pointer p-4 rounded-xl border transition-all duration-300 flex items-center gap-4 group relative overflow-hidden
                          ${selectedCharacter === char.id 
                            ? 'bg-primary/10 border-primary shadow-[0_0_15px_rgba(45,212,191,0.2)]' 
                            : 'bg-card/40 border-white/5 hover:bg-white/5 hover:border-white/10'}
                        `}
                      >
                         {/* Selection Indicator */}
                         {selectedCharacter === char.id && (
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary box-shadow-glow" />
                         )}

                        <div className="relative shrink-0">
                          <img 
                            src={char.asset} 
                            alt={char.name} 
                            className={`w-16 h-16 rounded-lg object-cover border-2 ${selectedCharacter === char.id ? 'border-primary' : 'border-transparent'}`} 
                          />
                          {!char.unlocked && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center rounded-lg">
                              <Clock size={20} className="text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className={`font-bold font-display truncate ${selectedCharacter === char.id ? 'text-primary' : 'text-foreground'}`}>
                            {char.name}
                          </h3>
                          <p className="text-xs text-muted-foreground font-ui uppercase tracking-wider">{char.role}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Character Details Preview */}
                <div className="hidden lg:flex bg-card/30 backdrop-blur-xl border border-white/10 rounded-2xl p-8 flex-col items-center text-center space-y-6 h-full justify-center relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/50 pointer-events-none" />
                  
                  <div className="relative w-64 h-64 z-10">
                     <div className="absolute inset-0 bg-primary/20 blur-[60px] rounded-full animate-pulse" />
                     <img 
                      src={characters.find(c => c.id === selectedCharacter)?.asset} 
                      className="relative w-full h-full object-cover rounded-2xl shadow-2xl border-2 border-white/10"
                    />
                  </div>
                  
                  <div className="z-10">
                    <h2 className="text-4xl font-display text-white">{characters.find(c => c.id === selectedCharacter)?.name}</h2>
                    <div className="flex items-center justify-center gap-2 mt-2">
                       <Badge variant="outline" className="border-primary/50 text-primary">{characters.find(c => c.id === selectedCharacter)?.role}</Badge>
                    </div>
                  </div>

                  <p className="text-muted-foreground leading-relaxed max-w-sm z-10">
                    {characters.find(c => c.id === selectedCharacter)?.description}
                  </p>

                  <div className="pt-8 w-full max-w-sm z-10">
                    <Button 
                      size="lg" 
                      className="w-full h-16 font-bold text-xl tracking-widest bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg hover:shadow-primary/20 transition-all"
                      onClick={handleStartRun}
                    >
                      INITIATE LINK
                    </Button>
                  </div>
                </div>
                
                {/* Mobile Start Button (Visible only on small screens) */}
                <div className="lg:hidden fixed bottom-6 left-6 right-6 z-50">
                    <Button 
                      size="lg" 
                      className="w-full h-16 font-bold text-xl tracking-widest bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg"
                      onClick={handleStartRun}
                    >
                      INITIATE LINK
                    </Button>
                </div>
              </motion.div>
            )}

            {/* UPGRADE SCREEN */}
            {currentScreen === 'upgrade' && (
               <motion.div 
                key="upgrade"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute inset-0 z-50 flex flex-col items-center justify-center p-6 bg-black/60 backdrop-blur-sm"
              >
                <h2 className="text-4xl font-display font-bold text-secondary mb-8 text-shadow-glow">SYSTEM UPGRADE</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl">
                   {['Plasma Rounds', 'Energy Shield', 'Speed Boost'].map((upgrade, i) => (
                      <Card 
                        key={i}
                        className="bg-card/90 border-white/10 hover:border-secondary hover:scale-105 transition-all cursor-pointer group relative overflow-hidden h-64 flex flex-col items-center justify-center text-center p-6"
                        onClick={handleUpgradeSelect}
                      >
                         <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                         
                         <div className="w-16 h-16 rounded-full bg-secondary/20 flex items-center justify-center mb-4 group-hover:bg-secondary/40 transition-colors">
                            {i === 0 && <Crosshair className="text-secondary w-8 h-8" />}
                            {i === 1 && <Shield className="text-secondary w-8 h-8" />}
                            {i === 2 && <Zap className="text-secondary w-8 h-8" />}
                         </div>
                         
                         <h3 className="text-xl font-bold font-display text-white mb-2">{upgrade}</h3>
                         <p className="text-sm text-muted-foreground">Increases effectiveness by 15%.</p>
                      </Card>
                   ))}
                </div>
              </motion.div>
            )}

            {/* RESULTS SCREEN */}
            {currentScreen === 'results' && (
               <motion.div 
                key="results"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-black/80 backdrop-blur-md absolute inset-0 z-50 flex flex-col items-center justify-center p-8 text-center"
              >
                <Skull size={64} className="text-destructive mb-6 animate-pulse" />
                <h2 className="text-5xl font-display font-bold text-destructive mb-2 tracking-widest">SIGNAL LOST</h2>
                <p className="text-muted-foreground font-mono mb-12">VESSEL DESTROYED // ECHO TERMINATED</p>

                <div className="grid grid-cols-2 gap-8 w-full max-w-md mb-12">
                   <div className="bg-card/50 p-6 rounded-xl border border-white/10">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Aether Collected</p>
                      <p className="text-3xl font-bold text-primary flex items-center justify-center gap-2">
                         <Zap size={24} /> +{Math.floor(Math.random() * 500)}
                      </p>
                   </div>
                   <div className="bg-card/50 p-6 rounded-xl border border-white/10">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Time Survived</p>
                      <p className="text-3xl font-bold text-white font-mono">
                         04:12
                      </p>
                   </div>
                </div>

                <div className="flex gap-4 w-full max-w-md">
                  <Button 
                    variant="outline" 
                    className="flex-1 h-14 border-white/10 hover:bg-white/5"
                    onClick={() => setScreen('menu')}
                  >
                    RETURN TO BASTION
                  </Button>
                  <Button 
                    className="flex-1 h-14 bg-primary text-primary-foreground hover:bg-primary/90 font-bold"
                    onClick={handleStartRun}
                  >
                    RETRY CYCLE
                  </Button>
                </div>
              </motion.div>
            )}
            
            {/* GAME HUD */}
            {currentScreen === 'game' && (
              <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-6">
                
                {/* Top HUD */}
                <div className="flex justify-between items-start w-full pointer-events-auto">
                   {/* HP Bar */}
                   <div className="bg-black/40 backdrop-blur border border-white/10 p-2 rounded-lg w-48 md:w-64">
                      <div className="flex justify-between text-xs font-bold text-white mb-1 uppercase tracking-wider">
                        <span>Hull Integrity</span>
                        <span>100%</span>
                      </div>
                      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-destructive to-orange-500 w-full" />
                      </div>
                   </div>

                   {/* XP Bar (Center) */}
                   <div className="hidden md:block flex-1 mx-8">
                      <div className="bg-black/40 backdrop-blur border border-white/10 h-3 rounded-full overflow-hidden relative">
                         <div 
                           className="h-full bg-secondary/80 transition-all duration-300" 
                           style={{ width: `${(xp / xpToNextLevel) * 100}%` }} 
                         />
                         <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white drop-shadow-md">
                            LVL {level}
                         </div>
                      </div>
                   </div>

                   {/* Timer */}
                   <div className="bg-black/40 backdrop-blur border border-white/10 px-4 py-2 rounded-lg">
                      <span className="text-xl md:text-2xl font-mono font-bold text-white tracking-widest">00:00</span>
                   </div>
                </div>

                {/* Mobile XP Bar (Bottom) */}
                <div className="md:hidden w-full mb-4 pointer-events-auto">
                    <div className="bg-black/40 backdrop-blur border border-white/10 h-3 rounded-full overflow-hidden relative">
                         <div 
                           className="h-full bg-secondary/80 transition-all duration-300" 
                           style={{ width: `${(xp / xpToNextLevel) * 100}%` }} 
                         />
                         <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white drop-shadow-md">
                            LVL {level}
                         </div>
                    </div>
                </div>

                {/* Bottom HUD - Skills & Dash */}
                <div className="flex items-end justify-between w-full pb-8 pointer-events-auto">
                   {/* Dash Button (Left for thumb) */}
                   <div className="md:hidden">
                       <Button 
                        size="icon" 
                        variant="outline" 
                        className="w-16 h-16 rounded-full border-2 border-white/20 bg-black/60 hover:bg-white/10 active:scale-95 transition-transform"
                        onClick={triggerDash}
                       >
                          <Wind className="w-8 h-8 text-white" />
                       </Button>
                   </div>

                   {/* Skills (Right) */}
                   <div className="flex gap-4 ml-auto">
                       {[1, 2, 3].map((i) => (
                         <div key={i} className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-black/60 border-2 border-white/20 flex items-center justify-center relative overflow-hidden group hover:border-primary cursor-pointer transition-colors active:scale-95">
                            <div className="absolute inset-0 bg-primary/20 translate-y-full group-hover:translate-y-0 transition-transform" />
                            
                            {i === 1 && <Sword className="text-white/70 w-6 h-6" />}
                            {i === 2 && <Crosshair className="text-white/70 w-6 h-6" />}
                            {i === 3 && <Shield className="text-white/70 w-6 h-6" />}
                         </div>
                       ))}
                   </div>
                </div>
              </div>
            )}

            {/* BASTION SCREEN */}
            {currentScreen === 'bastion' && (
              <motion.div 
                key="bastion"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-full max-w-4xl h-full flex flex-col"
              >
                  <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" size="icon" onClick={() => setScreen('menu')}>
                      <ChevronRight className="rotate-180" />
                    </Button>
                    <h2 className="text-3xl font-display text-white">THE BASTION</h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 h-full">
                     <div className="space-y-6">
                        <div className="bg-card/40 border border-white/10 p-6 rounded-xl">
                           <h3 className="text-xl font-bold font-display text-secondary mb-4 flex items-center gap-2">
                              <Clock className="w-6 h-6" /> CHRONO CORE
                           </h3>
                           <p className="text-muted-foreground text-sm mb-4">
                              Upgrade the core to unlock permanent stats and new technologies.
                           </p>
                           <div className="flex items-center justify-between mb-2">
                              <span className="text-xs uppercase tracking-wider text-muted-foreground">Current Level</span>
                              <span className="font-bold text-white">LVL 3</span>
                           </div>
                           <div className="h-2 bg-white/5 rounded-full overflow-hidden mb-6">
                              <div className="h-full bg-secondary w-[60%]" />
                           </div>
                           <Button 
                            className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90 font-bold"
                            onClick={handleBastionUpgrade}
                           >
                              UPGRADE (500 <Zap size={14} className="ml-1 inline" />)
                           </Button>
                        </div>

                        <div className="bg-card/40 border border-white/10 p-6 rounded-xl opacity-50">
                           <h3 className="text-xl font-bold font-display text-muted-foreground mb-4 flex items-center gap-2">
                              <Sword className="w-6 h-6" /> ARMORY
                           </h3>
                           <p className="text-muted-foreground text-sm">
                              Locked. Requires Chrono Core LVL 5.
                           </p>
                        </div>
                     </div>

                     <div className="relative hidden md:block rounded-xl overflow-hidden border border-white/10">
                        <img src="/assets/backgrounds/void-ruins.png" className="w-full h-full object-cover opacity-50 grayscale hover:grayscale-0 transition-all duration-700" />
                        <div className="absolute inset-0 flex items-center justify-center">
                           <h2 className="text-4xl font-display font-bold text-white/20 -rotate-12">SYSTEM OFFLINE</h2>
                        </div>
                     </div>
                  </div>
              </motion.div>
            )}

          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
