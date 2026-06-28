import { Navigation } from "lucide-react";

interface WindCompassProps {
  speed: number;
  degree: number;
  direction: string;
  gust?: number;
  theme?: "dark" | "light";
}

export default function WindCompass({ speed, degree, direction, gust, theme = "dark" }: WindCompassProps) {
  const isDark = theme === "dark";

  return (
    <div
      id="wind-compass"
      className="p-6 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-2xl shadow-2xl flex flex-col justify-between h-full hover:border-blue-500/20 dark:hover:border-blue-500/20 transition-all duration-500"
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-widest uppercase">
          Wind Direction
        </span>
        <Navigation className="w-4 h-4 text-blue-500 dark:text-blue-400 transform rotate-180" />
      </div>

      <div className="flex items-center space-x-6 my-auto">
        {/* SVG Compass Dial */}
        <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
          {/* Outer Compass Circle */}
          <svg className="absolute inset-0 w-full h-full transform -rotate-90">
            <circle
              cx="56"
              cy="56"
              r="52"
              fill="none"
              stroke={isDark ? "rgba(148, 163, 184, 0.1)" : "rgba(100, 116, 139, 0.15)"}
              strokeWidth="2.5"
            />
            {/* Compass degree ticks */}
            <circle
              cx="56"
              cy="56"
              r="46"
              fill="none"
              stroke={isDark ? "rgba(148, 163, 184, 0.05)" : "rgba(100, 116, 139, 0.08)"}
              strokeWidth="1"
              strokeDasharray="2 3"
            />
          </svg>

          {/* Cardinals Indicators */}
          <span className="absolute top-1 text-[8px] font-bold text-red-500">N</span>
          <span className="absolute bottom-1 text-[8px] font-bold text-slate-400 dark:text-slate-500">S</span>
          <span className="absolute right-1 text-[8px] font-bold text-slate-400 dark:text-slate-500">E</span>
          <span className="absolute left-1 text-[8px] font-bold text-slate-400 dark:text-slate-500">W</span>

          {/* Rotating Compass Pointer */}
          <div
            className="absolute flex items-center justify-center transition-transform duration-1000 ease-out"
            style={{ transform: `rotate(${degree}deg)` }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L17 18L12 14L7 18L12 2Z"
                fill="url(#compass-needle)"
                className="drop-shadow-[0_2px_4px_rgba(59,130,246,0.3)]"
              />
              <defs>
                <linearGradient id="compass-needle" x1="12" y1="2" x2="12" y2="18">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#1d4ed8" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* Center Hub */}
          <div className="w-2.5 h-2.5 bg-slate-200 dark:bg-slate-900 rounded-full border border-slate-400/40 dark:border-slate-200/40 z-10 shadow-sm"></div>
        </div>

        {/* Readings */}
        <div className="flex flex-col space-y-2">
          <div className="flex flex-col">
            <span className="text-3xl font-light text-slate-900 dark:text-white">{speed}</span>
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
              kph / speed
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {direction} ({degree}°)
            </span>
            {gust && (
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                Gusts up to {gust} kph
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
