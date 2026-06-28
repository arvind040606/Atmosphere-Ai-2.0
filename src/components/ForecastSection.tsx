import { Calendar, Clock, Sun, Moon, Cloud, CloudRain, ShieldAlert, Snowflake, CloudFog, CloudSun } from "lucide-react";
import { Forecast, HourForecast, ForecastDay, formatWeatherIconUrl } from "../types";

interface ForecastSectionProps {
  forecast: Forecast;
  isDay: boolean;
  theme?: "dark" | "light";
}

export default function ForecastSection({ forecast, isDay, theme = "dark" }: ForecastSectionProps) {
  if (!forecast || !forecast.forecastday || forecast.forecastday.length === 0) return null;

  const currentDay = forecast.forecastday[0];
  const hourlyForecast: HourForecast[] = currentDay.hour;
  const dailyForecast: ForecastDay[] = forecast.forecastday;

  // Map hourly conditions beautifully to Sun/Moon and appropriate weather icons
  const renderSmallWeatherIcon = (text: string, isDayVal: boolean) => {
    const normText = text.toLowerCase();
    
    // Clear / Sunny
    if (normText.includes("sunny") || normText.includes("clear")) {
      if (isDayVal) {
        return <Sun className="w-5 h-5 text-amber-500 animate-[spin_40s_linear_infinite] drop-shadow-[0_0_4px_rgba(245,158,11,0.4)]" />;
      } else {
        return <Moon className="w-5 h-5 text-indigo-300 animate-pulse drop-shadow-[0_0_4px_rgba(165,180,252,0.3)]" />;
      }
    }

    // Cloudy / Partly Cloudy / Overcast
    if (normText.includes("cloud") || normText.includes("overcast") || normText.includes("mist")) {
      if (normText.includes("partly") || normText.includes("few")) {
        return isDayVal ? (
          <CloudSun className="w-5 h-5 text-amber-400" />
        ) : (
          <div className="relative">
            <Cloud className="w-5 h-5 text-slate-400" />
            <Moon className="w-2.5 h-2.5 text-indigo-300 absolute -top-0.5 -right-0.5" />
          </div>
        );
      }
      return <Cloud className="w-5 h-5 text-slate-400" />;
    }

    // Rainy / Drizzle / Shower
    if (normText.includes("rain") || normText.includes("drizzle") || normText.includes("shower")) {
      return <CloudRain className="w-5 h-5 text-blue-400 animate-bounce" style={{ animationDuration: "3s" }} />;
    }

    // Stormy / Thunder
    if (normText.includes("thunder") || normText.includes("storm")) {
      return (
        <div className="relative">
          <Cloud className="w-5 h-5 text-slate-500" />
          <ShieldAlert className="w-3.5 h-3.5 text-yellow-500 absolute -bottom-0.5 -right-0.5 animate-pulse" />
        </div>
      );
    }

    // Snowy / Ice / Blizzard / Sleet / Hail
    if (normText.includes("snow") || normText.includes("sleet") || normText.includes("hail") || normText.includes("blizzard")) {
      return <Snowflake className="w-5 h-5 text-sky-300 animate-spin" style={{ animationDuration: "12s" }} />;
    }

    // Foggy / Mist / Haze
    if (normText.includes("fog") || normText.includes("haze")) {
      return <CloudFog className="w-5 h-5 text-slate-300" />;
    }

    // Fallback
    return isDayVal ? (
      <Sun className="w-5 h-5 text-amber-500" />
    ) : (
      <Moon className="w-5 h-5 text-indigo-300" />
    );
  };

  // Format local times nicely
  const formatTime = (timeStr: string) => {
    try {
      const parts = timeStr.split(" ");
      const timePart = parts[1] || parts[0];
      const hour = parseInt(timePart.split(":")[0], 10);
      const ampm = hour >= 12 ? "PM" : "AM";
      const displayHour = hour % 12 === 0 ? 12 : hour % 12;
      return `${displayHour} ${ampm}`;
    } catch (e) {
      return timeStr;
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      return `${days[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()}`;
    } catch (e) {
      return dateStr;
    }
  };

  // Find min/max across all 7 days for range progress calculations
  const allMaxTemps = dailyForecast.map((d) => d.day.maxtemp_c);
  const allMinTemps = dailyForecast.map((d) => d.day.mintemp_c);
  const absoluteMax = Math.max(...allMaxTemps);
  const absoluteMin = Math.min(...allMinTemps);
  const absoluteDiff = absoluteMax - absoluteMin;

  return (
    <div id="forecast-section" className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* 1. 24-HOUR INTERACTIVE SCROLLING TIMELINE */}
      <div
        id="hourly-scroller-container"
        className="lg:col-span-3 p-6 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-2xl shadow-2xl flex flex-col hover:border-blue-500/20 dark:hover:border-blue-500/20 transition-all duration-500 h-full"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2 text-slate-500 dark:text-slate-400">
            <Clock className="w-4 h-4 text-blue-500 dark:text-blue-400" />
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-widest uppercase">
              24-Hour Horizon Forecast
            </span>
          </div>
          <span className="text-[9px] bg-blue-500/10 dark:bg-blue-500/20 border border-blue-500/20 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 font-bold py-0.5 px-2 rounded-full uppercase tracking-wider">
            Realtime
          </span>
        </div>

        {/* Horizontal Scroll Area */}
        <div className="flex items-center space-x-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-800/80 scrollbar-track-transparent">
          {hourlyForecast.map((hour, idx) => {
            return (
              <div
                key={hour.time || idx}
                className="flex flex-col items-center justify-between min-w-[75px] py-4 bg-slate-50/80 hover:bg-slate-100 dark:bg-slate-950/40 dark:hover:bg-slate-800/40 border border-slate-100 dark:border-slate-800/50 rounded-xl transition-all duration-300"
              >
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold uppercase tracking-wider">
                  {idx === new Date().getHours() ? "NOW" : formatTime(hour.time)}
                </span>
                <div className="my-2 select-none pointer-events-none">
                  {renderSmallWeatherIcon(hour.condition.text, hour.is_day === 1)}
                </div>
                <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {Math.round(hour.temp_c)}°
                </span>
                <span className="text-[9px] text-blue-600 dark:text-blue-400 font-bold mt-1">
                  {hour.chance_of_rain > 15 ? `${hour.chance_of_rain}%` : ""}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. 7-DAY OUTLOOK LIST WITH TEMPERATURE PROGRESS BARS */}
      <div
        id="7day-outlook-container"
        className="lg:col-span-2 p-6 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-2xl shadow-2xl flex flex-col hover:border-blue-500/20 dark:hover:border-blue-500/20 transition-all duration-500 h-full"
      >
        <div className="flex items-center space-x-2 text-slate-500 dark:text-slate-400 mb-5">
          <Calendar className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-widest uppercase">
            7-Day Synoptic Outlook
          </span>
        </div>

        <div className="space-y-4 my-auto">
          {dailyForecast.map((day, idx) => {
            const minTemp = day.day.mintemp_c;
            const maxTemp = day.day.maxtemp_c;

            // Compute Apple Weather-style temperature slider range positions
            const leftOffset = absoluteDiff > 0 ? ((minTemp - absoluteMin) / absoluteDiff) * 100 : 0;
            const barWidth = absoluteDiff > 0 ? ((maxTemp - minTemp) / absoluteDiff) * 100 : 100;

            return (
              <div
                key={day.date || idx}
                className="flex items-center justify-between text-slate-800 dark:text-slate-200 text-xs font-semibold group py-1 border-b border-slate-100 dark:border-slate-900/40 last:border-0"
              >
                {/* Date / Day */}
                <span className="w-20 font-medium text-slate-500 dark:text-slate-400">
                  {idx === 0 ? "Today" : formatDate(day.date)}
                </span>

                {/* Condition Icon */}
                <div className="w-10 flex justify-center shrink-0 select-none pointer-events-none">
                  {renderSmallWeatherIcon(day.day.condition.text, true)}
                </div>

                {/* Temperature Range ProgressBar */}
                <div className="flex-1 flex items-center space-x-3.5 px-3">
                  <span className="w-6 text-right font-medium text-slate-400 dark:text-slate-500">
                    {Math.round(minTemp)}°
                  </span>

                  {/* Horizontal visual slider bar */}
                  <div className="relative flex-1 h-1.5 bg-slate-100 dark:bg-slate-950/60 rounded-full overflow-hidden">
                    <div
                      className="absolute top-0 h-full rounded-full bg-gradient-to-r from-blue-400 to-amber-400 shadow-[0_0_8px_rgba(59,130,246,0.3)]"
                      style={{
                        left: `${leftOffset}%`,
                        width: `${Math.max(barWidth, 8)}%`,
                      }}
                    />
                  </div>

                  <span className="w-6 text-left font-bold text-slate-800 dark:text-slate-200">
                    {Math.round(maxTemp)}°
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
