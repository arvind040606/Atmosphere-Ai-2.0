import { useState, useEffect } from "react";
import { Sun, Moon, MapPin, CloudSun, ShieldAlert, Sparkles, Navigation, Cloud, Info, Loader2, LayoutDashboard, Map, ArrowLeft, Thermometer, Wind, CloudRain, HelpCircle, Clock, Snowflake, CloudFog, X, Shield } from "lucide-react";
import { WeatherData, formatWeatherIconUrl } from "./types";
import SearchBar from "./components/SearchBar";
import WeatherBackgrounds from "./components/WeatherBackgrounds";
import WeatherMap from "./components/WeatherMap";
import AQIWidget from "./components/AQIWidget";
import WindCompass from "./components/WindCompass";
import AIBriefing from "./components/AIBriefing";
import ForecastSection from "./components/ForecastSection";
import {
  UVIndexWidget,
  SunriseSunsetWidget,
  HumidityDewpointWidget,
  VisibilityPressureWidget,
} from "./components/BentoWidgets";

export default function App() {
  const [theme] = useState<"dark" | "light">("dark");
  const [searchQuery, setSearchQuery] = useState("");
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"dashboard" | "map">("dashboard");
  const [locationTime, setLocationTime] = useState<string>("");
  const [locationDate, setLocationDate] = useState<string>("");
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [locationWarning, setLocationWarning] = useState<string | null>(null);

  // Track the current live time of the selected location based on its timezone ID
  useEffect(() => {
    const updateLocationTime = () => {
      if (weatherData?.location?.tz_id) {
        try {
          const now = new Date();
          const timeString = now.toLocaleTimeString("en-US", {
            timeZone: weatherData.location.tz_id,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
          });
          const dateString = now.toLocaleDateString("en-US", {
            timeZone: weatherData.location.tz_id,
            weekday: "short",
            month: "short",
            day: "numeric",
          });
          setLocationTime(timeString);
          setLocationDate(dateString);
        } catch (e) {
          console.error("TZ format error:", e);
          setLocationTime("");
          setLocationDate("");
        }
      } else {
        setLocationTime("");
        setLocationDate("");
      }
    };

    updateLocationTime();
    const interval = setInterval(updateLocationTime, 1000);
    return () => clearInterval(interval);
  }, [weatherData?.location?.tz_id]);

  // Map weather parameters to dynamic, highly styled, interactive Lucide weather icons
  const renderInteractiveWeatherIcon = (code: number, text: string, isDay: boolean) => {
    const normText = text.toLowerCase();

    // Clear / Sunny
    if (code === 1000) {
      if (isDay) {
        return (
          <div className="relative flex items-center justify-center w-16 h-16" id="weather-icon-sunny">
            <Sun className="w-14 h-14 text-amber-500 drop-shadow-[0_0_12px_rgba(245,158,11,0.5)] animate-[spin_20s_linear_infinite]" />
            <span className="absolute w-12 h-12 rounded-full bg-amber-500/15 blur-lg animate-pulse" />
          </div>
        );
      } else {
        return (
          <div className="relative flex items-center justify-center w-16 h-16" id="weather-icon-clear-night">
            <Moon className="w-12 h-12 text-indigo-300 drop-shadow-[0_0_12px_rgba(165,180,252,0.4)] animate-[pulse_3s_ease-in-out_infinite]" />
            <span className="absolute w-10 h-10 rounded-full bg-indigo-500/10 blur-lg animate-pulse" />
          </div>
        );
      }
    }

    // Cloudy / Partly Cloudy / Overcast
    if (normText.includes("cloud") || normText.includes("overcast")) {
      if (normText.includes("partly") || normText.includes("few")) {
        return (
          <div className="relative flex items-center justify-center w-16 h-16" id="weather-icon-partly-cloudy">
            {isDay ? (
              <CloudSun className="w-14 h-14 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.3)] animate-pulse" />
            ) : (
              <div className="relative flex items-center justify-center w-14 h-14">
                <Cloud className="w-12 h-12 text-slate-400 animate-bounce" style={{ animationDuration: "5s" }} />
                <Moon className="w-6 h-6 text-indigo-300 absolute -top-1 -right-1 animate-pulse" />
              </div>
            )}
          </div>
        );
      }
      return <Cloud className="w-14 h-14 text-slate-400 drop-shadow-[0_0_8px_rgba(148,163,184,0.3)] animate-bounce" style={{ animationDuration: "5s" }} id="weather-icon-cloudy" />;
    }

    // Rainy / Drizzle / Shower
    if (normText.includes("rain") || normText.includes("drizzle") || normText.includes("shower")) {
      return (
        <div className="relative flex items-center justify-center w-16 h-16" id="weather-icon-rainy">
          <CloudRain className="w-12 h-12 text-blue-400 drop-shadow-[0_0_8px_rgba(96,165,250,0.3)] animate-bounce" style={{ animationDuration: "3s" }} />
        </div>
      );
    }

    // Stormy / Thunder
    if (normText.includes("thunder") || normText.includes("storm")) {
      return (
        <div className="relative flex items-center justify-center w-16 h-16" id="weather-icon-stormy">
          <div className="relative">
            <Cloud className="w-12 h-12 text-slate-500" />
            <span className="absolute inset-0 bg-yellow-400/10 blur-md rounded-full animate-ping" style={{ animationDuration: "2s" }} />
            <ShieldAlert className="w-6 h-6 text-yellow-500 absolute -bottom-1 -right-1 animate-pulse" />
          </div>
        </div>
      );
    }

    // Snowy / Ice / Blizzard / Sleet / Hail
    if (normText.includes("snow") || normText.includes("sleet") || normText.includes("hail") || normText.includes("blizzard")) {
      return (
        <div className="relative flex items-center justify-center w-16 h-16" id="weather-icon-snowy">
          <Snowflake className="w-12 h-12 text-sky-200 drop-shadow-[0_0_8px_rgba(186,230,253,0.4)] animate-spin" style={{ animationDuration: "12s" }} />
        </div>
      );
    }

    // Foggy / Mist / Haze
    if (normText.includes("fog") || normText.includes("mist") || normText.includes("haze")) {
      return (
        <div className="relative flex items-center justify-center w-16 h-16" id="weather-icon-foggy">
          <div className="flex flex-col items-center">
            <CloudFog className="w-12 h-12 text-slate-300 animate-pulse" />
            <div className="w-10 h-1 bg-slate-400/30 rounded-full mt-1 animate-pulse" />
          </div>
        </div>
      );
    }

    // Default Fallback
    return isDay ? (
      <Sun className="w-12 h-12 text-amber-500 animate-[spin_16s_linear_infinite]" id="weather-icon-fallback-day" />
    ) : (
      <Moon className="w-12 h-12 text-indigo-300 animate-pulse" id="weather-icon-fallback-night" />
    );
  };

  // 1. Enforce Dark Mode Always
  useEffect(() => {
    document.documentElement.classList.add("dark");
    localStorage.setItem("atmosphere_theme", "dark");
  }, []);

  // 2. Continuous Live UTC / Local clock synchronization
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // 3. Main Data Fetch Hook
  useEffect(() => {
    if (!searchQuery) return;
    const fetchWeather = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/weather?q=${encodeURIComponent(searchQuery)}`);
        if (!response.ok) {
          let errorMsg = "Failed to load meteorological parameters.";
          try {
            const errData = await response.json();
            if (errData && errData.error) {
              errorMsg = `${errData.error}`;
            }
          } catch (_) { }
          throw new Error(errorMsg);
        }
        const data = await response.json();
        setWeatherData(data);
      } catch (err: any) {
        console.error("App fetch error:", err);
        setError(err.message || "Location matching parameters failed. Please try search formatting.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchWeather();
  }, [searchQuery]);

  // Save successful weather data searches to history
  useEffect(() => {
    if (weatherData && weatherData.location) {
      const loc = weatherData.location;
      const historyStr = localStorage.getItem("atmosphere_search_history");
      let currentHistory: any[] = [];
      if (historyStr) {
        try {
          currentHistory = JSON.parse(historyStr);
        } catch (e) {
          currentHistory = [];
        }
      }

      // Check if this location is already the most recent search
      const isDuplicate = currentHistory.length > 0 &&
        currentHistory[0].name.toLowerCase() === loc.name.toLowerCase() &&
        currentHistory[0].country.toLowerCase() === loc.country.toLowerCase();

      if (!isDuplicate) {
        const newItem = {
          id: `${loc.lat}-${loc.lon}-${Date.now()}`,
          name: loc.name,
          region: loc.region,
          country: loc.country,
          lat: loc.lat,
          lon: loc.lon,
          timestamp: Date.now(),
        };

        const filtered = currentHistory.filter(
          (item: any) => item.name.toLowerCase() !== loc.name.toLowerCase()
        );
        const updated = [newItem, ...filtered].slice(0, 5);
        localStorage.setItem("atmosphere_search_history", JSON.stringify(updated));
      }
    }
  }, [weatherData]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const fetchIPLocation = async () => {
    try {
      const res = await fetch("/api/vercel-ip-location");
      if (res.ok) {
        const data = await res.json();
        setSearchQuery(`${data.lat.toFixed(6)},${data.lon.toFixed(6)}`);
        setLocationWarning("Position estimated via IP address. For exact weather, search for your specific city above.");
      } else {
        throw new Error("Failed to fetch IP location");
      }
    } catch (err) {
      console.error("IP Geolocation fallback failed:", err);
      alert("Could not detect your location. Please type your city in the search bar.");
    } finally {
      setIsLocating(false);
    }
  };

  const handleGetLiveLocation = () => {
    if (!navigator.geolocation) {
      fetchIPLocation();
      return;
    }

    setIsLocating(true);
    setLocationWarning(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        setSearchQuery(`${latitude.toFixed(6)},${longitude.toFixed(6)}`);
        setIsLocating(false);
        if (accuracy && accuracy > 8000) {
          setLocationWarning(`Location estimated via network (accuracy within ~${Math.round(accuracy / 1000)} km). If this is incorrect, search for your city directly.`);
        }
      },
      (err) => {
        console.warn("Browser Geolocation failed or timed out, falling back to IP:", err);
        fetchIPLocation();
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  // Extract alerts if any
  const activeAlerts = weatherData?.alerts?.alert || [];

  return (
    <div id="atmosphere-app" className="relative min-h-screen flex flex-col justify-between transition-colors duration-1000 pb-8 overflow-hidden bg-transparent">

      {/* Top slim animated glow loading bar */}
      {isLoading && (
        <div className="fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 animate-pulse z-[9999]" />
      )}

      {/* Atmospheric Background Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 blur-[120px] rounded-full pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/10 blur-[120px] rounded-full pointer-events-none"></div>

      {/* Dynamic Animated Canvas Backgrounds Layer */}
      {weatherData && (
        <WeatherBackgrounds
          conditionCode={weatherData.current.condition.code}
          conditionText={weatherData.current.condition.text}
          isDay={weatherData.current.is_day === 1}
          theme={theme}
        />
      )}

      {/* Primary Dashboard Container */}
      <div className="w-full max-w-7xl mx-auto px-4 md:px-8 pt-6 space-y-6 z-10">

        {/* HEADER RAIL - Sleek Interface Styling */}
        <header id="dashboard-header" className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 py-4 px-4 md:py-5 md:px-10 bg-white/70 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/50 backdrop-blur-xl rounded-2xl shadow-2xl transition-colors duration-500 z-[10010] relative">
          <div className="flex items-center justify-between w-full md:w-auto">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
                <CloudSun className="w-5 h-5 text-white animate-pulse" />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-semibold tracking-tight text-slate-900 dark:text-white leading-none">
                  Atmosphere AI
                </h1>
                <p className="text-[9px] md:text-[10px] text-slate-500 dark:text-slate-400 font-mono tracking-widest uppercase mt-1">
                  Professional Weather Intelligence
                </p>
              </div>
            </div>
            
            {/* Mobile-only GPS Quick Trigger button in the first row to keep layout compact */}
            <button
              onClick={handleGetLiveLocation}
              disabled={isLocating}
              aria-label="Detect live location"
              className="md:hidden p-2.5 bg-gradient-to-br from-blue-500/10 to-indigo-500/10 dark:from-blue-500/15 dark:to-indigo-500/15 border border-blue-500/20 dark:border-blue-500/30 rounded-xl text-blue-600 dark:text-blue-400 hover:text-white active:scale-95 transition-all shadow-sm shrink-0 cursor-pointer flex items-center justify-center relative"
            >
              <Navigation className={`w-4 h-4 ${isLocating ? "animate-spin text-blue-500" : "rotate-45"}`} />
              <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
              </span>
            </button>
          </div>

          {/* Clock Display */}
          <div className="hidden lg:flex flex-col items-end text-right">
            {locationTime ? (
              <>
                <span className="text-sm font-mono font-bold text-blue-500 dark:text-blue-400">{locationTime}</span>
                <span className="text-[9px] font-mono text-slate-500 dark:text-slate-400 tracking-wider uppercase">
                  {weatherData?.location?.name || "SELECTED"} TIME
                </span>
              </>
            ) : (
              <>
                <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">{currentTime}</span>
                <span className="text-[9px] font-mono text-slate-400 dark:text-slate-500 tracking-wider">LOCAL SYSTEM TIME</span>
              </>
            )}
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 md:gap-4 w-full md:w-auto">
            {/* Screen Toggles */}
            <div className="flex bg-slate-100/80 dark:bg-slate-950/60 p-1 rounded-xl border border-slate-200/80 dark:border-slate-800/60 backdrop-blur-md shrink-0 w-full md:w-auto">
              <button
                onClick={() => setActiveTab("dashboard")}
                className={`flex-1 flex items-center justify-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${activeTab === "dashboard"
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-500/15"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Dashboard</span>
              </button>
              <button
                onClick={() => setActiveTab("map")}
                className={`flex-1 flex items-center justify-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${activeTab === "map"
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-500/15"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
              >
                <Map className="w-3.5 h-3.5" />
                <span>Radar Map</span>
              </button>
            </div>

            {/* Search Input widget */}
            <div className="w-full md:w-auto flex-1">
              <SearchBar
                onSearch={handleSearch}
                isLoading={isLoading}
                placeholder={weatherData ? `${weatherData.location.name}, ${weatherData.location.region || weatherData.location.country}` : ""}
                onLocate={handleGetLiveLocation}
                isLocating={isLocating}
              />
            </div>

            {/* Desktop-only GPS Locator button */}
            <button
              id="header-gps-locate-btn"
              onClick={handleGetLiveLocation}
              disabled={isLocating}
              aria-label="Detect live location"
              title="Detect live location"
              className="hidden md:flex p-3 bg-gradient-to-br from-blue-500/10 to-indigo-500/10 dark:from-blue-500/15 dark:to-indigo-500/15 border border-blue-500/20 dark:border-blue-500/30 rounded-full text-blue-600 dark:text-blue-400 hover:text-white dark:hover:text-white hover:from-blue-600 hover:to-indigo-600 dark:hover:from-blue-500 dark:hover:to-indigo-500 hover:border-blue-500 dark:hover:border-blue-400 backdrop-blur-md transition-all shadow-md shrink-0 cursor-pointer group relative items-center justify-center"
            >
              <Navigation className={`w-4 h-4 ${isLocating ? "animate-spin text-blue-500" : "group-hover:rotate-45 transition-transform"}`} />
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500"></span>
              </span>
            </button>
          </div>
        </header>

        {/* ERROR/ALERT PANEL OVERLAY */}
        {error && (
          <div className="p-5 bg-red-500/10 border border-red-500/20 rounded-2xl backdrop-blur-xl text-red-500 dark:text-red-400 text-xs font-semibold flex items-center space-x-3">
            <ShieldAlert className="w-4 h-4 text-red-500 dark:text-red-400 animate-bounce" />
            <span>{error}</span>
          </div>
        )}

        {/* LOW ACCURACY WARNING */}
        {locationWarning && (
          <div className="p-5 bg-amber-500/10 border border-amber-500/20 rounded-2xl backdrop-blur-xl text-amber-500 dark:text-amber-400 text-xs font-semibold flex items-center justify-between gap-3 animate-in fade-in duration-300">
            <div className="flex items-center space-x-3">
              <Info className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
              <span>{locationWarning}</span>
            </div>
            <button
              onClick={() => setLocationWarning(null)}
              className="text-[10px] uppercase font-bold tracking-wider hover:text-amber-300 p-1 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ACTIVE EXTREME ALERT BANNER - ALWAYS VISIBLE */}
        <div className={`p-5 rounded-2xl backdrop-blur-xl text-xs font-semibold flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-300 border ${activeAlerts.length > 0
          ? "bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-500"
          : theme === "dark"
            ? "bg-slate-900/40 border-slate-800/50 text-slate-400"
            : "bg-white/70 border-slate-200/80 text-slate-600 shadow-sm"
          }`}>
          {activeAlerts.length > 0 ? (
            <>
              <div className="flex items-center space-x-3">
                <ShieldAlert className="w-5 h-5 text-amber-500 animate-pulse shrink-0" />
                <div>
                  <span className="font-bold uppercase tracking-wider block text-[10px]">ACTIVE METEOROLOGICAL ALERT: {activeAlerts[0].event}</span>
                  <span className="text-slate-700 dark:text-slate-300 text-[11px] mt-0.5 block leading-relaxed">{activeAlerts[0].headline || activeAlerts[0].desc}</span>
                </div>
              </div>
              <span className="text-[9px] bg-amber-500/20 border border-amber-500/30 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-full font-bold uppercase tracking-wide self-start md:self-auto shrink-0">
                {activeAlerts[0].severity || "Moderate"}
              </span>
            </>
          ) : (
            <>
              <div className="flex items-center space-x-3">
                <ShieldAlert className="w-5 h-5 text-emerald-500 shrink-0" />
                <div>
                  <span className="font-bold uppercase tracking-wider block text-[10px] text-emerald-600 dark:text-emerald-400">METEOROLOGICAL ALERTS</span>
                  <span className="text-slate-600 dark:text-slate-400 text-[11px] mt-0.5 block leading-relaxed">
                    Weather conditions are currently stable. No active severe weather alerts, advisories, or meteorological hazard warnings have been issued for {weatherData ? weatherData.location.name : "this location"}.
                  </span>
                </div>
              </div>
              <span className="text-[9px] bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-2.5 py-1 rounded-full font-bold uppercase tracking-wide self-start md:self-auto shrink-0">
                Stable Outlook
              </span>
            </>
          )}
        </div>

        {/* MAIN BODY DASHBOARD */}
        {weatherData ? (
          <div id="dashboard-content" className="space-y-6">

            {activeTab === "dashboard" ? (
              <>
                {/* HERO SECTION - Temperature Card + AI briefings */}
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

                  {/* PRIMARY VISUAL CURRENT STATUS CARD */}
                  <div className="lg:col-span-2 p-5 sm:p-8 bg-white/70 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/50 backdrop-blur-xl rounded-2xl shadow-2xl flex flex-col justify-between hover:border-blue-500/20 dark:hover:border-blue-500/20 transition-all duration-500 h-full relative overflow-hidden">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center space-x-1.5 text-slate-800 dark:text-slate-200">
                          <MapPin className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                            {weatherData.location.name}
                          </h2>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium tracking-wide mt-1">
                          {weatherData.location.region ? `${weatherData.location.region}, ` : ""}{weatherData.location.country}
                        </p>
                        {locationTime && (
                          <div className="mt-3 flex items-center gap-1.5 bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/20 dark:border-blue-500/30 px-2.5 py-1 rounded-lg text-[10px] text-blue-600 dark:text-blue-300 font-mono w-fit shadow-sm">
                            <Clock className="w-3.5 h-3.5 text-blue-500 animate-pulse" />
                            <span>Local Time: {locationTime}</span>
                          </div>
                        )}
                      </div>
                      <span className="text-[9px] bg-blue-500/10 dark:bg-blue-500/20 border border-blue-500/20 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                        CURRENT OUTLOOK
                      </span>
                    </div>

                    <div className="my-8 flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-6xl font-light text-slate-900 dark:text-white tracking-tighter">
                          {Math.round(weatherData.current.temp_c)}°C
                        </span>
                        <span className="text-sm font-semibold text-slate-500 dark:text-slate-400 mt-1">
                          {weatherData.current.condition.text}
                        </span>
                      </div>

                      {/* High Quality Dynamic Weather Icon */}
                      <div className="flex items-center justify-center bg-slate-100/70 dark:bg-slate-800/30 border border-slate-200/60 dark:border-slate-700/50 rounded-2xl p-4 shadow-inner">
                        {renderInteractiveWeatherIcon(weatherData.current.condition.code, weatherData.current.condition.text, weatherData.current.is_day === 1)}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 border-t border-slate-200/60 dark:border-slate-800/50 pt-6 text-xs text-slate-500 dark:text-slate-400 font-medium">
                      <div className="flex flex-col">
                        <span className="text-[10px] text-slate-400 dark:text-slate-500">Feels Like</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold mt-0.5">
                          {Math.round(weatherData.current.feelslike_c)}°
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] text-slate-400 dark:text-slate-500">Precipitation</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold mt-0.5">
                          {weatherData.current.precip_mm} mm
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] text-slate-400 dark:text-slate-500">Cloudiness</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold mt-0.5">
                          {weatherData.current.cloud}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Sophisticated AI Intelligence briefing section */}
                  <div className="lg:col-span-3">
                    <AIBriefing weatherData={weatherData} />
                  </div>
                </div>

                {/* FORECAST SECTION */}
                <ForecastSection forecast={weatherData.forecast} isDay={weatherData.current.is_day === 1} theme={theme} />

                {/* METEOROLOGICAL BENTO GRID */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <AQIWidget aqi={weatherData.current.air_quality} />
                  <WindCompass
                    speed={weatherData.current.wind_kph}
                    degree={weatherData.current.wind_degree}
                    direction={weatherData.current.wind_dir}
                    gust={weatherData.current.gust_kph}
                    theme={theme}
                  />
                  <div className="grid grid-cols-1 gap-6">
                    <UVIndexWidget uv={weatherData.current.uv} theme={theme} />
                    <HumidityDewpointWidget humidity={weatherData.current.humidity} feelsLikeC={weatherData.current.feelslike_c} theme={theme} />
                  </div>
                  <div className="grid grid-cols-1 gap-6">
                    <SunriseSunsetWidget
                      sunrise={weatherData.forecast.forecastday[0].astro.sunrise}
                      sunset={weatherData.forecast.forecastday[0].astro.sunset}
                      theme={theme}
                    />
                    <VisibilityPressureWidget
                      visibility={weatherData.current.vis_km}
                      pressure={weatherData.current.pressure_mb}
                      theme={theme}
                    />
                  </div>
                </div>

                {/* SPECTACULAR PROMOTIONAL RADAR CENTER CARD */}
                <div className="p-5 sm:p-8 bg-gradient-to-r from-white/80 via-blue-500/5 to-white/80 dark:from-slate-900/60 dark:via-blue-950/20 dark:to-slate-900/60 border border-slate-200/80 dark:border-slate-800/60 backdrop-blur-xl rounded-2xl shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6 hover:border-blue-500/25 dark:hover:border-blue-500/25 transition-all duration-500">
                  <div className="flex items-center space-x-4">
                    <div className="w-14 h-14 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex items-center justify-center text-blue-500 dark:text-blue-400 shrink-0 shadow-lg shadow-blue-500/5">
                      <Map className="w-7 h-7 text-blue-500 dark:text-blue-400 animate-pulse" />
                    </div>
                    <div>
                      <h3 className="text-md font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        Global Satellite Interactive Radar
                        <span className="text-[9px] font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 py-0.5 px-2 rounded-full uppercase tracking-wider font-semibold">Active</span>
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl mt-1 leading-relaxed">
                        Explore stunning, high-definition Esri satellite photography fused with real-time temperature gradients, wind vectors, precipitation indexes, and cloud cover overlays. Pin-drop any coordinates instantly.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setActiveTab("map");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="flex items-center space-x-2 py-3 px-6 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-500/25 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <span>Launch Tracking Center</span>
                    <Sparkles className="w-4 h-4 text-blue-200 animate-bounce" />
                  </button>
                </div>
              </>
            ) : (
              /* DEDICATED METEOROLOGICAL MAP CENTER SCREEN */
              <div id="dedicated-radar-screen" className="space-y-6">

                {/* BACK NAVIGATION AND INTERFACE BANNER */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between p-6 bg-white/70 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/50 backdrop-blur-xl rounded-2xl shadow-xl gap-4 transition-all duration-500">
                  <div className="flex items-center space-x-4">
                    <button
                      onClick={() => setActiveTab("dashboard")}
                      className="flex items-center justify-center p-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white rounded-xl transition-all shadow-md cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div>
                      <span className="text-[9px] font-mono text-blue-600 dark:text-blue-400 tracking-widest uppercase font-semibold">GEOGRAPHICAL TELEMETRY</span>
                      <h2 className="text-md font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2 mt-0.5">
                        Global Meteorological Radar Studio
                        <span className="text-[9px] font-mono bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 py-0.5 px-2 rounded-full uppercase tracking-wider font-semibold">Hybrid View</span>
                      </h2>
                    </div>
                  </div>

                  {/* ACTIVE WEATHER SNIPPET */}
                  <div className="flex items-center gap-3 bg-slate-100/80 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800/60 p-3 rounded-xl">
                    <div className="text-right">
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-none">{weatherData.location.name}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-1">{weatherData.location.lat.toFixed(4)}°, {weatherData.location.lon.toFixed(4)}°</p>
                    </div>
                    <div className="w-px h-8 bg-slate-200 dark:bg-slate-800/60" />
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-blue-600 dark:text-blue-400">{Math.round(weatherData.current.temp_c)}°C</span>
                      <div className="w-8 h-8 flex items-center justify-center [&_svg]:!w-7 [&_svg]:!h-7 [&_svg]:!min-w-7 [&_svg]:!min-h-7 [&_span]:hidden">
                        {renderInteractiveWeatherIcon(weatherData.current.condition.code, weatherData.current.condition.text, weatherData.current.is_day === 1)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* THE EDGE-TO-EDGE SAT INTERACTIVE MAP PANEL */}
                <div id="map-section" className="space-y-3">
                  <div className="flex items-center space-x-2 text-slate-500 dark:text-slate-400 px-1">
                    <Sparkles className="w-4 h-4 text-emerald-500 dark:text-emerald-400 animate-pulse" />
                    <span className="text-xs font-semibold tracking-widest uppercase text-slate-600 dark:text-slate-300">
                      High-Definition Planetary Satellite Overlay
                    </span>
                  </div>
                  <WeatherMap
                    lat={weatherData.location.lat}
                    lon={weatherData.location.lon}
                    cityName={`${weatherData.location.name}, ${weatherData.location.country}`}
                    temp={weatherData.current.temp_c}
                    conditionText={weatherData.current.condition.text}
                    humidity={weatherData.current.humidity}
                    windKph={weatherData.current.wind_kph}
                    theme={theme}
                    isLoading={isLoading}
                    onMapClick={(lat, lon) => {
                      handleSearch(`${lat.toFixed(5)},${lon.toFixed(5)}`);
                    }}
                    onSearch={(query) => {
                      handleSearch(query);
                    }}
                  />
                </div>

                {/* SATELLITE STATS CARD GRID */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 bg-white/70 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/50 backdrop-blur-xl rounded-xl flex items-center space-x-3.5 transition-colors duration-500">
                    <Thermometer className="w-5 h-5 text-red-500 dark:text-red-400 shrink-0" />
                    <div>
                      <span className="text-[9px] text-slate-500 dark:text-slate-400 font-mono tracking-wider block uppercase">THERMAL EXPONENT</span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 block">{weatherData.current.temp_c}°C / {weatherData.current.temp_f}°F</span>
                    </div>
                  </div>
                  <div className="p-4 bg-white/70 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/50 backdrop-blur-xl rounded-xl flex items-center space-x-3.5 transition-colors duration-500">
                    <Wind className="w-5 h-5 text-blue-500 dark:text-blue-400 shrink-0" />
                    <div>
                      <span className="text-[9px] text-slate-500 dark:text-slate-400 font-mono tracking-wider block uppercase">VELOCITY VECTORS</span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 block">{weatherData.current.wind_kph} km/h ({weatherData.current.wind_dir})</span>
                    </div>
                  </div>
                  <div className="p-4 bg-white/70 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/50 backdrop-blur-xl rounded-xl flex items-center space-x-3.5 transition-colors duration-500">
                    <CloudRain className="w-5 h-5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                    <div>
                      <span className="text-[9px] text-slate-500 dark:text-slate-400 font-mono tracking-wider block uppercase">PRECIP INDEX</span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 block">{weatherData.current.precip_mm} mm (Accum)</span>
                    </div>
                  </div>
                  <div className="p-4 bg-white/70 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/50 backdrop-blur-xl rounded-xl flex items-center space-x-3.5 transition-colors duration-500">
                    <HelpCircle className="w-5 h-5 text-amber-500 dark:text-amber-400 shrink-0" />
                    <div>
                      <span className="text-[9px] text-slate-500 dark:text-slate-400 font-mono tracking-wider block uppercase">ATMOSPHERE INDEX</span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 block">{weatherData.current.condition.text}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

          </div>
        ) : isLoading ? (
          /* FULL SCREEN SKELETON LOADING STATE */
          <div id="dashboard-skeleton" className="p-12 text-center flex flex-col items-center justify-center space-y-4 min-h-[400px]">
            <Loader2 className="w-12 h-12 text-blue-400 animate-spin" />
            <h3 className="text-sm font-semibold text-slate-400 tracking-wider">
              SYNCHRONIZING SECURE GLOBAL WEATHER STREAM PARAMETERS...
            </h3>
          </div>
        ) : (
          /* Landing/Welcome Screen asking for location */
          <div id="landing-ask-location" className="p-10 md:p-16 text-center flex flex-col items-center justify-center space-y-8 bg-white/70 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/50 backdrop-blur-2xl rounded-2xl shadow-2xl transition-all duration-500 min-h-[400px]">
            <div className="relative flex items-center justify-center w-24 h-24 bg-gradient-to-br from-blue-500/10 to-indigo-500/10 dark:from-blue-500/20 dark:to-indigo-500/30 rounded-3xl border border-blue-500/20 dark:border-blue-500/30 shadow-lg shadow-blue-500/5 animate-pulse">
              <CloudSun className="w-12 h-12 text-blue-600 dark:text-blue-400 animate-bounce" style={{ animationDuration: "3s" }} />
              <Sparkles className="w-5 h-5 text-indigo-400 absolute top-2 right-2 animate-ping" />
            </div>

            <div className="max-w-md space-y-3">
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Welcome to Atmosphere AI
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Atmosphere AI provides professional, high-fidelity real-time meteorological intelligence. To get started, please share your location or search for any global city above.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 w-full max-w-sm justify-center pt-2">
              <button
                onClick={handleGetLiveLocation}
                disabled={isLocating}
                className="w-full sm:w-auto flex items-center justify-center space-x-2 py-3 px-6 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-500/25 active:scale-95 transition-all cursor-pointer disabled:opacity-55"
              >
                {isLocating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Accessing GPS...</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-4 h-4 text-white rotate-45" />
                    <span>Detect My Location</span>
                  </>
                )}
              </button>
            </div>

            {/* Premium Touch: Search History Quick Select */}
            {(() => {
              const historyStr = localStorage.getItem("atmosphere_search_history");
              let history: any[] = [];
              if (historyStr) {
                try {
                  history = JSON.parse(historyStr);
                } catch (e) { }
              }
              if (history && history.length > 0) {
                return (
                  <div className="w-full max-w-lg pt-6 border-t border-slate-200/60 dark:border-slate-800/50 space-y-3">
                    <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 tracking-wider uppercase block">
                      RECENT SEARCHES
                    </span>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {history.map((item: any) => (
                        <button
                          key={item.id}
                          onClick={() => handleSearch(`${item.lat},${item.lon}`)}
                          className="flex items-center space-x-1.5 py-2 px-3.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-950/40 dark:hover:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800/60 rounded-xl text-xs text-slate-700 dark:text-slate-300 font-medium transition-all cursor-pointer"
                        >
                          <span>{item.flag || "📍"}</span>
                          <span>{item.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              }
              return null;
            })()}
          </div>
        )}
      </div>

      {/* MINIMAL APPLE-STYLE FOOTER */}
      <footer id="atmosphere-footer" className="w-full max-w-7xl mx-auto px-6 md:px-10 py-8 border-t border-slate-200 dark:border-slate-900 bg-white/60 dark:bg-slate-950/50 backdrop-blur-md rounded-2xl mt-12 z-10 transition-colors duration-500">
        <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-6">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider">Atmosphere AI</span>
            <span className="text-xs text-slate-500">Professional Weather Intelligence Platform</span>
          </div>
          <div className="flex flex-col items-center gap-1 md:self-center">
            <span className="text-[10px] text-slate-400 dark:text-slate-600 uppercase tracking-[0.2em] mb-1">Engineered for Precision</span>
            <span className="text-xs text-slate-600 dark:text-slate-400">Designed & Developed by Arvind Madaan</span>
          </div>
          <div className="flex gap-6 text-xs text-slate-500 dark:text-slate-400">
            <a href="https://github.com/arvind040606" target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-white transition-colors">GitHub</a>
            <a href="https://www.linkedin.com/in/arvindmadaan2704" target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-white transition-colors">LinkedIn</a>
            <button
              onClick={(e) => { e.preventDefault(); setShowPrivacy(true); }}
              className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Privacy
            </button>
          </div>
        </div>
        <div className="flex justify-center border-t border-slate-100 dark:border-slate-900/40 pt-6">
          <span className="text-[10px] text-slate-400 dark:text-slate-600 uppercase tracking-[0.3em]"><span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>© 2026 Atmosphere AI</span>
        </div>
      </footer>

      {/* SECURE HIGH-FIDELITY PRIVACY POLICY MODAL */}
      {showPrivacy && (
        <div className="fixed inset-0 z-[10020] flex items-center justify-center p-4 md:p-6 select-none animate-[fadeIn_0.2s_ease-out]">
          {/* Backdrop Blur */}
          <div
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-md cursor-pointer"
            onClick={() => setShowPrivacy(false)}
          />

          {/* Modal Container */}
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl backdrop-blur-xl overflow-hidden animate-[scaleUp_0.3s_cubic-bezier(0.16,1,0.3,1)] max-h-[85vh] flex flex-col z-[10030]">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-500/10 dark:bg-blue-500/20 rounded-lg text-blue-600 dark:text-blue-400">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wider">Privacy Policy</h3>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono tracking-wider">ATMOSPHERE AI SECURITY COMPLIANCE</p>
                </div>
              </div>
              <button
                onClick={() => setShowPrivacy(false)}
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="p-6 overflow-y-auto space-y-6 text-slate-600 dark:text-slate-300 select-text font-sans scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">1. Privacy First Philosophy</h4>
                <p className="text-xs leading-relaxed">
                  Atmosphere AI is engineered with a strict <strong>local-first</strong> and zero-tracking model. We believe that your current location, weather search habits, and atmospheric parameters belong strictly to you. No personal databases are used to store your device identifier or profile details.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">2. Location Data & Geolocation</h4>
                <p className="text-xs leading-relaxed">
                  When you select <strong>"Use Device Location"</strong>, latitude and longitude coordinates are processed directly within the client browser environment to fetch immediate meteorological coordinates.
                  These locations are never saved on our remote backend, never sold to advertisers, and are fully cleared upon terminating your session or reloading the application.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">3. Encrypted Search Stream</h4>
                <p className="text-xs leading-relaxed">
                  All atmospheric search queries processed through our search interfaces are encrypted in transit using industry-standard <strong>HTTPS TLS 1.3</strong> before contacting weather API stream partners (WeatherAPI). No marketing tags, fingerprint trackers, or demographic profiling trackers are appended.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">4. Third-Party Meteorological APIs</h4>
                <p className="text-xs leading-relaxed">
                  To serve precise, up-to-the-minute atmospheric variables, air quality metrics, and future radar charts, Atmosphere AI securely queries the public weather stream and interactive map caching servers. Any communication is subject to high-grade secure parameters, and no PII (Personally Identifiable Information) is ever exposed.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">5. Complete Transparency</h4>
                <p className="text-xs leading-relaxed">
                  Atmosphere AI remains 100% ad-free and tracker-free. There are no tracking scripts, third-party analytics pixels, or profiling modules active in this application interface.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 dark:text-slate-500 font-mono flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                <span>LAST MODIFIED: JUNE 27, 2026</span>
                <span>COMPLIANT STATUS: SECURED</span>
              </div>
            </div>

            {/* Footer / Close CTA */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setShowPrivacy(false)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs rounded-xl transition-all shadow-md shadow-blue-500/10 hover:shadow-blue-500/25 active:scale-95 cursor-pointer"
              >
                Acknowledge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
