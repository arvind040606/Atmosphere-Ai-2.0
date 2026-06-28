import { Sun, Sunset, Eye, AlertCircle, Droplets, Compass } from "lucide-react";

// 1. UV INDEX WIDGET
interface UVIndexWidgetProps {
  uv: number;
  theme?: "dark" | "light";
}
export function UVIndexWidget({ uv, theme = "dark" }: UVIndexWidgetProps) {
  const getUVStatus = (uvValue: number) => {
    if (uvValue <= 2) return { text: "Low", desc: "No protection needed.", color: "text-emerald-500 dark:text-emerald-400", bar: "bg-emerald-500" };
    if (uvValue <= 5) return { text: "Moderate", desc: "Wear sunscreen & SPF.", color: "text-amber-500 dark:text-yellow-400", bar: "bg-amber-500 dark:bg-yellow-500" };
    if (uvValue <= 7) return { text: "High", desc: "Wear sunglasses & hat.", color: "text-orange-500 dark:text-orange-400", bar: "bg-orange-500" };
    return { text: "Very High", desc: "Avoid midday sun.", color: "text-red-500 dark:text-red-400", bar: "bg-red-500" };
  };

  const status = getUVStatus(uv);

  return (
    <div className="p-6 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-2xl shadow-2xl flex flex-col justify-between h-full hover:border-blue-500/20 dark:hover:border-blue-500/20 transition-all duration-500">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-widest uppercase">UV Index</span>
        <Sun className="w-4 h-4 text-amber-500 dark:text-amber-400" />
      </div>

      <div className="flex flex-col space-y-2.5 my-auto">
        <div className="flex items-baseline space-x-1.5">
          <span className="text-3xl font-light text-slate-900 dark:text-white">{uv}</span>
          <span className={`text-sm font-semibold ${status.color}`}>{status.text}</span>
        </div>

        {/* Custom Progress bar */}
        <div className="relative h-1.5 w-full bg-slate-100 dark:bg-slate-950/60 rounded-full overflow-hidden">
          <div
            className={`absolute top-0 left-0 h-full rounded-full ${status.bar}`}
            style={{ width: `${Math.min((uv / 11) * 100, 100)}%` }}
          />
        </div>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400 font-medium leading-relaxed mt-2">{status.desc}</p>
    </div>
  );
}

// 2. SUNRISE / SUNSET ORBIT WIDGET
interface SunriseSunsetWidgetProps {
  sunrise: string;
  sunset: string;
  theme?: "dark" | "light";
}
export function SunriseSunsetWidget({ sunrise, sunset, theme = "dark" }: SunriseSunsetWidgetProps) {
  const isDark = theme === "dark";

  return (
    <div className="p-6 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-2xl shadow-2xl flex flex-col justify-between h-full hover:border-blue-500/20 dark:hover:border-blue-500/20 transition-all duration-500">
      <div className="flex items-center justify-between mb-4">
        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-widest uppercase">Heliocentric Cycle</span>
        <Sunset className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
      </div>

      {/* SVG Solar Curve */}
      <div className="relative w-full h-14 flex items-center justify-center my-1">
        <svg viewBox="0 0 100 30" className="w-full h-full" fill="none">
          {/* Horizon Line */}
          <line x1="0" y1="28" x2="100" y2="28" stroke={isDark ? "rgba(148,163,184,0.1)" : "rgba(100,116,139,0.15)"} strokeWidth="1" />
          {/* Sunrise-Sunset Curve */}
          <path
            d="M 5 28 A 45 35 0 0 1 95 28"
            stroke="url(#solar-curve)"
            strokeWidth="1.5"
            strokeDasharray="2 2"
          />
          {/* Animated Sun Position marker */}
          <circle cx="50" cy="11" r="3" fill="#f59e0b" className="animate-pulse" />
          <defs>
            <linearGradient id="solar-curve" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.4" />
              <stop offset="50%" stopColor="#fbbf24" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.4" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-slate-200/60 dark:border-slate-900/40 pt-3.5">
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-500 uppercase tracking-wider">Sunrise</span>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{sunrise}</span>
        </div>
        <div className="flex flex-col text-right">
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-500 uppercase tracking-wider">Sunset</span>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{sunset}</span>
        </div>
      </div>
    </div>
  );
}

// 3. HUMIDITY & DEWPOINT WIDGET
interface HumidityDewpointWidgetProps {
  humidity: number;
  feelsLikeC: number;
  theme?: "dark" | "light";
}
export function HumidityDewpointWidget({ humidity, feelsLikeC, theme = "dark" }: HumidityDewpointWidgetProps) {
  // Simple approximation of dew point based on humidity & temperature
  const dewPoint = (feelsLikeC - ((100 - humidity) / 5)).toFixed(1);

  return (
    <div className="p-6 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-2xl shadow-2xl flex flex-col justify-between h-full hover:border-blue-500/20 dark:hover:border-blue-500/20 transition-all duration-500">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-widest uppercase">Moisture indices</span>
        <Droplets className="w-4 h-4 text-teal-500 dark:text-teal-400" />
      </div>

      <div className="flex flex-col space-y-2 my-auto">
        <div className="flex items-baseline space-x-1.5">
          <span className="text-3xl font-light text-slate-900 dark:text-white">{humidity}%</span>
          <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">Optimal</span>
        </div>

        <div className="relative h-1.5 w-full bg-slate-100 dark:bg-slate-950/60 rounded-full overflow-hidden">
          <div
            className="absolute top-0 left-0 h-full rounded-full bg-teal-500"
            style={{ width: `${humidity}%` }}
          />
        </div>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400 font-medium mt-2 leading-relaxed">
        The calculated dew point value is currently {dewPoint}°C.
      </p>
    </div>
  );
}

// 4. VISIBILITY & PRESSURE WIDGET
interface VisibilityPressureWidgetProps {
  visibility: number;
  pressure: number;
  theme?: "dark" | "light";
}
export function VisibilityPressureWidget({ visibility, pressure, theme = "dark" }: VisibilityPressureWidgetProps) {
  const getPressureTrend = (p: number) => {
    if (p > 1013) return "High Pressure (Calm)";
    if (p < 1009) return "Low Pressure (Stormy)";
    return "Normal Barometric Index";
  };

  return (
    <div className="p-6 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-2xl shadow-2xl grid grid-cols-2 gap-4 h-full hover:border-blue-500/20 dark:hover:border-blue-500/20 transition-all duration-500">
      <div className="flex flex-col justify-between h-full pr-2 border-r border-slate-200/60 dark:border-slate-900/40">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-wider uppercase">Visibility</span>
          <Eye className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
        </div>
        <div className="my-auto flex flex-col">
          <span className="text-2xl font-light text-slate-900 dark:text-white">{visibility} km</span>
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-normal mt-1">Excellent clarity.</span>
        </div>
      </div>

      <div className="flex flex-col justify-between h-full pl-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-wider uppercase">Barometer</span>
          <Compass className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
        </div>
        <div className="my-auto flex flex-col">
          <span className="text-2xl font-light text-slate-900 dark:text-white">{pressure} mb</span>
          <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mt-1">
            {getPressureTrend(pressure)}
          </span>
        </div>
      </div>
    </div>
  );
}
