import { useRef, useState, useCallback } from 'react';
import { motion, useSpring, AnimatePresence, useReducedMotion } from 'framer-motion';
import { CloudRain, Compass, Sun, Volume2, VolumeX, Aperture } from 'lucide-react';
import {
  FullscreenEye,
  IRIS_PIGMENTS,
} from './components/FullscreenEye';
import { useEyeGaze, type EyeMood } from './hooks/useEyeGaze';
import {
  useSouthNetherlandsWeather,
  describeWeatherCodeDutch,
} from './hooks/useSouthNetherlandsWeather';
import { eyeSound } from './utils/eyeAudio';

function moodWhisperDutch(
  mood: EyeMood,
  isRainingLive: boolean,
  rainCityName: string | undefined,
  pigmentLabel: string
): string {
  switch (mood) {
    case 'hypnotized':
      return `diepe focus · ${pigmentLabel.toLowerCase()}`;
    case 'startled':
      return 'geschrokken';
    case 'squinting':
      return 'kijkt terug…';
    case 'drowsy':
      return 'dommelt weg';
    case 'crying':
      return isRainingLive && rainCityName
        ? `regen in ${rainCityName}`
        : 'tranen over het glas';
    default:
      return pigmentLabel.toLowerCase();
  }
}

export default function App() {
  const eyeStageRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const [pigmentIndex, setPigmentIndex] = useState(0);
  const [morphTrigger, setMorphTrigger] = useState(0);
  const [spotlightActive, setSpotlightActive] = useState(false);
  const [simulateRain, setSimulateRain] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const selectedPigment = IRIS_PIGMENTS[pigmentIndex];
  const weather = useSouthNetherlandsWeather();

  const isRainingEffectActive = weather.isRainingLive || simulateRain;
  const effectiveRainIntensity = weather.isRainingLive
    ? Math.min(1, 0.6 + weather.maxPrecipitationMm * 0.22)
    : simulateRain
      ? 0.86
      : 0;

  const gaze = useEyeGaze(eyeStageRef, {
    spotlightActive,
    isRaining: isRainingEffectActive,
  });

  // Soft golden cursor aura ("vuurvliegje") floating subtly on desktop
  const orbX = useSpring(gaze.pointerX, { stiffness: 260, damping: 28 });
  const orbY = useSpring(gaze.pointerY, { stiffness: 260, damping: 28 });

  const handleCyclePigment = useCallback(() => {
    setHasInteracted(true);
    setPigmentIndex((prev) => (prev + 1) % IRIS_PIGMENTS.length);
  }, []);

  const handleRequestBlinkMorph = () => {
    setHasInteracted(true);
    setMorphTrigger((c) => c + 1);
  };

  const handleToggleSound = () => {
    setHasInteracted(true);
    const next = eyeSound.toggle();
    setSoundEnabled(next);
  };

  const handleToggleRain = () => {
    setHasInteracted(true);
    setSimulateRain((prev) => !prev);
  };

  const handleToggleSpotlight = () => {
    setHasInteracted(true);
    setSpotlightActive((prev) => !prev);
  };

  const handleToggleGyro = () => {
    setHasInteracted(true);
    if (gaze.gyroStatus === 'active') {
      gaze.disableGyroscope();
    } else {
      void gaze.requestGyroscope();
    }
  };

  const weatherWhisper = (() => {
    if (weather.status === 'loading') return 'Zuid-Nederland…';
    if (weather.status === 'error' || !weather.primaryCity) {
      return simulateRain ? 'Zuid-Nederland · regen gesimuleerd' : 'Zuid-Nederland';
    }
    const city = weather.primaryCity;
    const temp = city.temperature.toFixed(1).replace('.', ',');
    const cond = describeWeatherCodeDutch(city.weatherCode).toLowerCase();
    if (city.isRaining) {
      const mm = Math.max(city.precipitation, city.rain).toFixed(1).replace('.', ',');
      return `${city.name} · ${temp} °C · ${mm} mm/u`;
    }
    return simulateRain
      ? `${city.name} · ${temp} °C · regen gesimuleerd`
      : `${city.name} · ${temp} °C · ${cond}`;
  })();

  const liveCaption = moodWhisperDutch(
    gaze.mood,
    weather.isRainingLive,
    weather.primaryCity?.name,
    selectedPigment.label
  );

  return (
    <main className="relative flex h-[100dvh] w-screen flex-col items-center justify-between overflow-hidden bg-[#040406] text-[#F5F3EE]">
      {/* Subtle floating cursor light speck (desktop pointer only) */}
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{ x: orbX, y: orbY }}
          className="pointer-events-none fixed top-0 left-0 z-30 hidden -translate-x-1/2 -translate-y-1/2 md:block"
        >
          <div
            className="rounded-full transition-all duration-300"
            style={{
              width: spotlightActive ? 44 : 18,
              height: spotlightActive ? 44 : 18,
              background: spotlightActive
                ? 'radial-gradient(circle, rgba(255,244,214,0.85) 0%, rgba(212,168,83,0.18) 45%, rgba(212,168,83,0) 72%)'
                : 'radial-gradient(circle, rgba(232,201,136,0.55) 0%, rgba(212,168,83,0) 70%)',
            }}
          />
        </motion.div>
      )}

      {/* Whisper-quiet top edge: domain signature & live Zuid-Nederland weather */}
      <div className="z-20 flex w-full items-center justify-between gap-4 px-6 pt-6 sm:px-10 sm:pt-8">
        <span className="font-serif text-lg tracking-wide text-[#F5F3EE]/55 select-none whitespace-nowrap">
          eyeballcreations.nl
        </span>

        <button
          type="button"
          onClick={handleToggleRain}
          title="Klik om het Zuid-Nederland tranen-effect te testen"
          className="cursor-pointer font-mono text-xs text-[#A39E93]/75 tabular-nums transition-colors hover:text-[#E8C988] whitespace-nowrap truncate"
        >
          {weatherWhisper}
        </button>
      </div>

      {/* Center Fullscreen Living Eye */}
      <div
        ref={eyeStageRef}
        className="relative z-10 flex w-full flex-1 flex-col items-center justify-center px-4"
      >
        <FullscreenEye
          gazeX={gaze.gazeX}
          gazeY={gaze.gazeY}
          pupilScale={gaze.pupilScale}
          gravityTiltX={gaze.gravityTiltX}
          pigment={selectedPigment}
          mood={gaze.mood}
          startleCount={gaze.startleCount}
          morphTrigger={morphTrigger}
          isRaining={isRainingEffectActive}
          rainIntensity={effectiveRainIntensity}
          spotlightActive={spotlightActive}
          onCyclePigment={handleCyclePigment}
          onHypnosisChange={(active) => {
            setHasInteracted(true);
            gaze.setHypnotized(active);
          }}
          onPulsePupil={() => {
            setHasInteracted(true);
            gaze.pulsePupil(0.64);
          }}
        />

        {/* Fleeting poetic state whisper beneath the eye */}
        <div className="mt-7 h-6 text-center sm:mt-10">
          <AnimatePresence mode="wait">
            <motion.p
              key={hasInteracted ? liveCaption : 'intro-hint'}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.3 }}
              className="font-serif text-base italic tracking-wide text-[#A39E93]/70 sm:text-lg"
            >
              {hasInteracted
                ? liveCaption
                : 'beweeg · klik om te knipperen · dubbelklik voor een nieuwe iris · houd vast'}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      {/* Ultra-minimalist floating sensory dock at bottom edge */}
      <div className="z-20 flex items-center justify-center px-4 pb-6 sm:pb-8">
        <div className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#0B0B0F]/75 px-2.5 py-1.5 backdrop-blur-md transition-opacity duration-300 opacity-75 hover:opacity-100">
          <button
            type="button"
            onClick={handleRequestBlinkMorph}
            aria-label={`Wissel iris (${selectedPigment.label})`}
            title={`Iris: ${selectedPigment.label}`}
            className="flex h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-xs text-[#D2CEC5] transition-colors hover:bg-white/[0.06] hover:text-[#F5F3EE] whitespace-nowrap"
          >
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-white/30"
              style={{ backgroundColor: selectedPigment.swatch }}
            />
            <span className="hidden sm:inline">Iris</span>
          </button>

          <button
            type="button"
            onClick={handleToggleRain}
            aria-pressed={isRainingEffectActive}
            aria-label="Tranen-effect bij regen"
            title={isRainingEffectActive ? 'Tranen actief' : 'Simuleer regen in Zuid-Nederland'}
            className={`flex h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-xs transition-colors whitespace-nowrap ${
              isRainingEffectActive
                ? 'bg-[#D4A853]/18 text-[#E8C988]'
                : 'text-[#A39E93] hover:bg-white/[0.06] hover:text-[#F5F3EE]'
            }`}
          >
            <CloudRain className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Tranen</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSpotlight}
            aria-pressed={spotlightActive}
            aria-label="Lichtbundel voor pupilreflex"
            title={spotlightActive ? 'Lichtbundel uit' : 'Lichtbundel aan'}
            className={`flex h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-xs transition-colors whitespace-nowrap ${
              spotlightActive
                ? 'bg-[#D4A853]/18 text-[#E8C988]'
                : 'text-[#A39E93] hover:bg-white/[0.06] hover:text-[#F5F3EE]'
            }`}
          >
            <Sun className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Licht</span>
          </button>

          {gaze.gyroStatus !== 'unsupported' && (
            <button
              type="button"
              onClick={handleToggleGyro}
              aria-pressed={gaze.gyroStatus === 'active'}
              aria-label="Activeer mobiele gyroscoop"
              title={
                gaze.gyroStatus === 'active'
                  ? 'Gyroscoop actief'
                  : 'Bestuur met gyroscoop'
              }
              className={`flex h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-xs transition-colors whitespace-nowrap ${
                gaze.gyroStatus === 'active'
                  ? 'bg-[#D4A853]/18 text-[#E8C988]'
                  : 'text-[#A39E93] hover:bg-white/[0.06] hover:text-[#F5F3EE]'
              }`}
            >
              <Compass className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Gyro</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Geluid dempen' : 'Zet subtiel geluid aan'}
            title={soundEnabled ? 'Geluid uit' : 'Geluid aan'}
            className={`flex h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-xs transition-colors whitespace-nowrap ${
              soundEnabled
                ? 'bg-[#D4A853]/18 text-[#E8C988]'
                : 'text-[#A39E93] hover:bg-white/[0.06] hover:text-[#F5F3EE]'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 shrink-0" />
            ) : (
              <VolumeX className="h-4 w-4 shrink-0" />
            )}
            <span className="hidden sm:inline">Geluid</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setHasInteracted(true);
              gaze.setHypnotized(gaze.mood !== 'hypnotized');
            }}
            aria-pressed={gaze.mood === 'hypnotized'}
            aria-label="Hypnose-modus"
            title="Hypnose"
            className={`flex h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-xs transition-colors whitespace-nowrap ${
              gaze.mood === 'hypnotized'
                ? 'bg-[#D4A853]/18 text-[#E8C988]'
                : 'text-[#A39E93] hover:bg-white/[0.06] hover:text-[#F5F3EE]'
            }`}
          >
            <Aperture className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Hypnose</span>
          </button>
        </div>
      </div>
    </main>
  );
}
