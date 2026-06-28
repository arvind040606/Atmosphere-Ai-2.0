import { Shield, Sparkles, AlertTriangle, AlertOctagon } from "lucide-react";
import { AirQuality } from "../types";

interface AQIWidgetProps {
  aqi?: AirQuality;
}

export default function AQIWidget({ aqi }: AQIWidgetProps) {
  if (!aqi) return null;

  const epaIndex = aqi["us-epa-index"];

  // Get AQI Status info
  const getAQIStatus = (index: number) => {
    switch (index) {
      case 1:
        return {
          label: "Good",
          color: "bg-emerald-500",
          textColor: "text-emerald-400",
          borderColor: "border-emerald-500/20",
          bgLight: "bg-emerald-500/10",
          description: "Ideal atmospheric quality. Low risk to human health.",
          icon: Sparkles,
        };
      case 2:
        return {
          label: "Moderate",
          color: "bg-yellow-500",
          textColor: "text-yellow-400",
          borderColor: "border-yellow-500/20",
          bgLight: "bg-yellow-500/10",
          description: "Acceptable quality. Sensitive individuals should monitor.",
          icon: Shield,
        };
      case 3:
        return {
          label: "Unhealthy for Sensitive Groups",
          color: "bg-orange-500",
          textColor: "text-orange-400",
          borderColor: "border-orange-500/20",
          bgLight: "bg-orange-500/10",
          description: "General public not affected. Sensitive groups may experience irritation.",
          icon: AlertTriangle,
        };
      default:
        return {
          label: "Unhealthy",
          color: "bg-red-500",
          textColor: "text-red-400",
          borderColor: "border-red-500/20",
          bgLight: "bg-red-500/10",
          description: "Unhealthy atmosphere. Active kids/adults should limit exposure.",
          icon: AlertOctagon,
        };
    }
  };

  const status = getAQIStatus(epaIndex);
  const Icon = status.icon;

  // Pollutants breakdown
  const pollutants = [
    { name: "PM2.5", value: Math.round(aqi.pm2_5), unit: "µg/m³", max: 55 },
    { name: "PM10", value: Math.round(aqi.pm10), unit: "µg/m³", max: 150 },
    { name: "O₃", value: Math.round(aqi.o3), unit: "µg/m³", max: 120 },
    { name: "NO₂", value: Math.round(aqi.no2), unit: "µg/m³", max: 100 },
  ];

  return (
    <div
      id="aqi-widget"
      className="p-6 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-2xl shadow-2xl flex flex-col justify-between h-full hover:border-blue-500/20 dark:hover:border-blue-500/20 transition-all duration-500"
    >
      <div className="flex items-center justify-between mb-4">
        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-widest uppercase">
          Air Quality Index
        </span>
        <Icon className={`w-4 h-4 ${status.textColor}`} />
      </div>

      <div className="flex flex-col space-y-2">
        <div className="flex items-baseline space-x-2">
          <span className="text-3xl font-light text-slate-900 dark:text-white">{epaIndex}</span>
          <span className={`text-sm font-semibold ${status.textColor}`}>{status.label}</span>
        </div>

        {/* AQI Indicator Bar */}
        <div className="relative h-1.5 w-full bg-slate-100 dark:bg-slate-950/60 rounded-full overflow-hidden mt-1">
          <div
            className={`absolute top-0 left-0 h-full rounded-full ${status.color}`}
            style={{ width: `${Math.min((epaIndex / 6) * 100, 100)}%` }}
          />
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-2">{status.description}</p>
      </div>

      {/* Pollutant breakdown Grid */}
      <div className="grid grid-cols-2 gap-3 mt-4">
        {pollutants.map((p) => {
          const percentage = Math.min((p.value / p.max) * 100, 100);
          return (
            <div
              key={p.name}
              className="p-2.5 bg-slate-50/80 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-900/40 rounded-xl flex flex-col"
            >
              <div className="flex justify-between items-center text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                <span>{p.name}</span>
                <span className="font-mono text-[9px] text-slate-400 dark:text-slate-500">
                  {p.value} {p.unit}
                </span>
              </div>
              <div className="h-1 bg-slate-200/60 dark:bg-slate-950/40 rounded-full mt-1.5 overflow-hidden">
                <div
                  className="h-full bg-blue-500/80 rounded-full"
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
