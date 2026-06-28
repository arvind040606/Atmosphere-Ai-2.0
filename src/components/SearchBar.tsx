import { useState, useEffect, useRef, KeyboardEvent, useCallback } from "react";
import {
  Search, MapPin, X, Loader2, Clock, Navigation, Globe, Landmark,
  Train, Building2, Mountain, Plane, AlertCircle
} from "lucide-react";
import { LocationSearchResult, SearchHistoryItem } from "../types";

// Extended result type with intelligent search fields
interface IntelligentSearchResult extends LocationSearchResult {
  flag?: string;
  confidence?: number;
  type?: string;
  class?: string;
  displayName?: string;
  population?: number;
  source?: string;
}

interface SearchBarProps {
  onSearch: (query: string) => void;
  isLoading: boolean;
  placeholder?: string;
  onLocate?: () => void;
  isLocating?: boolean;
}

// Icon for place type
function PlaceTypeIcon({ type, cls }: { type?: string; cls?: string }) {
  const t = (type || "").toLowerCase();
  const c = (cls || "").toLowerCase();
  if (t === "city" || t === "town" || t === "municipality") return <Building2 className="w-3.5 h-3.5 text-blue-400" />;
  if (t === "village" || t === "hamlet") return <MapPin className="w-3.5 h-3.5 text-green-400" />;
  if (c === "tourism" || t === "attraction" || t === "museum" || t === "monument") return <Landmark className="w-3.5 h-3.5 text-amber-400" />;
  if (c === "railway" || t === "station") return <Train className="w-3.5 h-3.5 text-purple-400" />;
  if (c === "aeroway" || t === "aerodrome") return <Plane className="w-3.5 h-3.5 text-sky-400" />;
  if (c === "natural" || t === "peak" || t === "mountain") return <Mountain className="w-3.5 h-3.5 text-emerald-400" />;
  if (c === "place" || t === "country" || t === "state") return <Globe className="w-3.5 h-3.5 text-slate-400" />;
  return <MapPin className="w-3.5 h-3.5 text-slate-400" />;
}

// Confidence badge color
function confidenceBadgeClass(score?: number): string {
  if (!score) return "bg-slate-700/50 text-slate-400";
  if (score >= 90) return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
  if (score >= 70) return "bg-blue-500/20 text-blue-400 border-blue-500/30";
  if (score >= 50) return "bg-amber-500/20 text-amber-400 border-amber-500/30";
  return "bg-slate-700/50 text-slate-400";
}

// Type label display
function typeLabel(type?: string, cls?: string): string {
  const t = (type || "").toLowerCase();
  const c = (cls || "").toLowerCase();
  if (t === "city") return "City";
  if (t === "town") return "Town";
  if (t === "village") return "Village";
  if (t === "hamlet") return "Hamlet";
  if (t === "municipality") return "Municipality";
  if (t === "attraction") return "Landmark";
  if (t === "station" || c === "railway") return "Station";
  if (c === "aeroway") return "Airport";
  if (t === "country") return "Country";
  if (t === "state" || t === "province") return "State";
  return "Location";
}

export default function SearchBar({ onSearch, isLoading, placeholder, onLocate, isLocating }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<IntelligentSearchResult[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isTypingLoading, setIsTypingLoading] = useState(false);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load history on dropdown open
  useEffect(() => {
    const history = localStorage.getItem("atmosphere_search_history");
    if (history) {
      try { setSearchHistory(JSON.parse(history)); }
      catch (_) { setSearchHistory([]); }
    }
  }, [isDropdownOpen]);

  const saveToHistory = (loc: { name: string; region: string; country: string; lat: number; lon: number }) => {
    const newItem: SearchHistoryItem = {
      id: `${loc.lat}-${loc.lon}-${Date.now()}`,
      name: loc.name,
      region: loc.region,
      country: loc.country,
      lat: loc.lat,
      lon: loc.lon,
      timestamp: Date.now(),
    };
    const filtered = searchHistory.filter(
      (item) => item.name.toLowerCase() !== loc.name.toLowerCase()
    );
    const updated = [newItem, ...filtered].slice(0, 8);
    setSearchHistory(updated);
    localStorage.setItem("atmosphere_search_history", JSON.stringify(updated));
  };

  // Intelligent autocomplete with debounce
  useEffect(() => {
    if (query.length < 2) {
      setSuggestions([]);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      return;
    }

    setIsTypingLoading(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        if (response.ok) {
          const data: IntelligentSearchResult[] = await response.json();
          setSuggestions(data);
        }
      } catch (err) {
        console.error("Autocomplete error:", err);
      } finally {
        setIsTypingLoading(false);
      }
    }, 280);

    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query]);

  // Outside click handler
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectLocation = (loc: IntelligentSearchResult) => {
    saveToHistory(loc);
    // Always pass lat,lon — never ambiguous city name
    onSearch(`${loc.lat},${loc.lon}`);
    setQuery("");
    setLocationLabel(`${loc.name}${loc.region ? ", " + loc.region : ""}`);
    setIsDropdownOpen(false);
    setSelectedIndex(-1);
    inputRef.current?.blur();
  };

  const handleClearHistory = () => {
    setSearchHistory([]);
    localStorage.removeItem("atmosphere_search_history");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const items = query.length >= 2 ? suggestions : searchHistory;
    const count = items.length;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIsDropdownOpen(true);
      setSelectedIndex((prev) => (prev + 1 >= count ? 0 : prev + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIsDropdownOpen(true);
      setSelectedIndex((prev) => (prev - 1 < 0 ? count - 1 : prev - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < count) {
        handleSelectLocation(items[selectedIndex] as IntelligentSearchResult);
      } else if (query.trim().length > 0) {
        onSearch(query.trim());
        setIsDropdownOpen(false);
        inputRef.current?.blur();
      }
    } else if (e.key === "Escape") {
      setIsDropdownOpen(false);
      setSelectedIndex(-1);
      inputRef.current?.blur();
    }
  };

  const showSuggestions = query.length >= 2;

  return (
    <div id="atmosphere-search-container" ref={containerRef} className="relative w-full max-w-xl mx-auto z-[9999]">
      <div className="relative group">
        <div className="flex items-center w-full bg-slate-100/90 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/50 rounded-full py-3 px-5 shadow-lg group-focus-within:border-blue-500/50 group-focus-within:dark:border-blue-500/40 transition-all duration-300">
          <Search className="w-5 h-5 text-slate-500 dark:text-slate-400 mr-3 group-focus-within:text-blue-500 group-focus-within:dark:text-blue-400 transition-colors shrink-0" />
          <input
            id="search-input"
            ref={inputRef}
            type="text"
            placeholder={placeholder || "City, landmark, airport, postal code, coordinates..."}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsDropdownOpen(true);
              setSelectedIndex(-1);
            }}
            onFocus={() => setIsDropdownOpen(true)}
            onKeyDown={handleKeyDown}
            aria-label="Search any location globally"
            className="w-full bg-transparent border-none text-slate-900 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-base md:text-sm font-medium outline-none min-w-0"
          />

          {isLocating ? (
            <Loader2 className="w-5 h-5 text-blue-500 animate-spin ml-2 shrink-0" />
          ) : isTypingLoading || isLoading ? (
            <Loader2 className="w-5 h-5 text-blue-500 dark:text-blue-400 animate-spin ml-2 shrink-0" />
          ) : query ? (
            <button
              onClick={() => { setQuery(""); setSuggestions([]); inputRef.current?.focus(); }}
              aria-label="Clear input"
              className="p-1 hover:bg-slate-200/60 dark:hover:bg-slate-800/40 rounded-full transition-colors ml-2 shrink-0"
            >
              <X className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onLocate}
              title="Detect live location via GPS"
              className="p-1.5 hover:bg-slate-200/60 dark:hover:bg-slate-800/40 rounded-full transition-colors ml-2 shrink-0 group/locate"
            >
              <Navigation className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover/locate:text-blue-500 dark:group-hover/locate:text-blue-400 transition-colors" />
            </button>
          )}
        </div>
      </div>

      {/* Dropdown Panel */}
      {isDropdownOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white/97 dark:bg-slate-900/97 backdrop-blur-2xl border border-slate-200 dark:border-slate-800/50 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200 z-[9999]">

          {/* GPS / Live Location Button — always visible */}
          <div className="p-2 pb-0">
            <button
              type="button"
              onClick={onLocate}
              disabled={isLocating}
              className="w-full p-3 flex items-center justify-between cursor-pointer transition-all bg-gradient-to-r from-blue-500/10 to-indigo-500/10 hover:from-blue-500/18 hover:to-indigo-500/18 dark:from-blue-500/15 dark:to-indigo-500/15 dark:hover:from-blue-500/25 dark:hover:to-indigo-500/25 border border-blue-500/20 dark:border-blue-500/30 rounded-xl text-blue-600 dark:text-blue-400"
            >
              <div className="flex items-center space-x-3">
                <Navigation className={`w-4 h-4 ${isLocating ? "animate-spin" : "animate-pulse"} text-blue-500`} />
                <span className="text-xs font-semibold">
                  {isLocating ? "Detecting precise location..." : "Use my current location"}
                </span>
              </div>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/10 border border-blue-500/25 text-blue-500 tracking-wider uppercase font-bold shrink-0">
                GPS
              </span>
            </button>
          </div>

          {!showSuggestions ? (
            /* ── History Panel ── */
            <div className="p-2 flex flex-col gap-1">
              <div className="flex items-center justify-between px-3 py-2 mt-1">
                <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.1em] text-slate-400 dark:text-slate-500 uppercase">
                  <Clock className="w-3 h-3" /> Recent Searches
                </span>
                {searchHistory.length > 0 && (
                  <button
                    onClick={handleClearHistory}
                    className="text-[10px] font-bold text-red-400/70 hover:text-red-400 transition-colors cursor-pointer uppercase tracking-tight"
                  >
                    Clear All
                  </button>
                )}
              </div>
              {searchHistory.length === 0 ? (
                <div className="px-4 py-5 text-center text-xs text-slate-400 dark:text-slate-500 flex flex-col items-center gap-2">
                  <Globe className="w-8 h-8 text-slate-300 dark:text-slate-700 stroke-1" />
                  <span>Search any city, landmark, or airport worldwide</span>
                  <div className="flex flex-wrap gap-1.5 justify-center mt-1">
                    {["Golden Temple", "Eiffel Tower", "JFK Airport", "28.6139,77.2090"].map((ex) => (
                      <button
                        key={ex}
                        onClick={() => { setQuery(ex); setIsDropdownOpen(true); inputRef.current?.focus(); }}
                        className="text-[10px] px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 dark:hover:text-blue-400 transition-colors border border-slate-200 dark:border-slate-700"
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-0.5">
                  {searchHistory.map((item, idx) => {
                    const isSelected = selectedIndex === idx;
                    return (
                      <div
                        key={item.id}
                        onClick={() => handleSelectLocation(item as unknown as IntelligentSearchResult)}
                        className={`p-3 flex items-center gap-3 cursor-pointer rounded-xl transition-all ${
                          isSelected
                            ? "bg-blue-500/10 dark:bg-blue-500/20 border border-blue-500/20"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent"
                        }`}
                      >
                        <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                        </div>
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className={`text-sm font-semibold truncate ${isSelected ? "text-blue-600 dark:text-blue-300" : "text-slate-800 dark:text-slate-200"}`}>
                            {item.name}
                          </span>
                          <span className={`text-[11px] truncate ${isSelected ? "text-blue-500/70" : "text-slate-400 dark:text-slate-500"}`}>
                            {item.region ? `${item.region}, ` : ""}{item.country}
                          </span>
                        </div>
                        <span className={`text-[10px] font-mono shrink-0 ${isSelected ? "text-blue-400" : "text-slate-400 dark:text-slate-500"}`}>
                          {item.lat.toFixed(2)}, {item.lon.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* ── Intelligent Suggestion Panel ── */
            <div className="p-2 flex flex-col gap-1">
              <div className="flex items-center justify-between px-3 py-2 mt-1">
                <span className="text-[10px] font-bold tracking-[0.1em] text-slate-400 dark:text-slate-500 uppercase">
                  {isTypingLoading ? "Searching globally..." : suggestions.length > 0 ? `${suggestions.length} results found` : "No results"}
                </span>
                {!isTypingLoading && suggestions.length > 0 && (
                  <span className="text-[9px] text-slate-400/60 dark:text-slate-600 italic">Ranked by relevance</span>
                )}
              </div>

              {isTypingLoading && (
                <div className="px-4 py-5 flex flex-col items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                    <span className="text-xs text-slate-400">Searching Nominatim, Photon, WeatherAPI...</span>
                  </div>
                </div>
              )}

              {!isTypingLoading && suggestions.length === 0 && (
                <div className="px-4 py-5 text-center flex flex-col items-center gap-2">
                  <AlertCircle className="w-7 h-7 text-amber-400/60 stroke-1" />
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    No results found. Check spelling or try a nearby landmark.
                  </span>
                  <div className="flex flex-wrap gap-1.5 justify-center mt-1">
                    {["Amritsar", "Golden Temple", "Delhi", "Mumbai"].map((s) => (
                      <button
                        key={s}
                        onClick={() => setQuery(s)}
                        className="text-[10px] px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-blue-500 transition-colors border border-slate-200 dark:border-slate-700"
                      >
                        Try "{s}"
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!isTypingLoading && suggestions.length > 0 && (
                <div className="flex flex-col gap-0.5 max-h-72 overflow-y-auto">
                  {suggestions.map((item, idx) => {
                    const isSelected = selectedIndex === idx;
                    const label = typeLabel(item.type, item.class);
                    const flag = item.flag || "🌍";
                    const conf = item.confidence;
                    const isTopResult = idx === 0 && (conf || 0) >= 80;

                    return (
                      <div
                        key={item.id}
                        onClick={() => handleSelectLocation(item)}
                        className={`p-3 flex items-start gap-3 cursor-pointer rounded-xl transition-all ${
                          isSelected
                            ? "bg-blue-500/10 dark:bg-blue-500/20 border border-blue-500/25"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent"
                        }`}
                      >
                        {/* Flag / Icon */}
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-lg ${
                          isSelected ? "bg-blue-500/15 dark:bg-blue-500/25" : "bg-slate-100 dark:bg-slate-800"
                        }`}>
                          <span className="text-base leading-none">{flag}</span>
                        </div>

                        {/* Main content */}
                        <div className="flex flex-col min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-sm font-semibold ${isSelected ? "text-blue-600 dark:text-blue-300" : "text-slate-800 dark:text-slate-200"}`}>
                              {item.name}
                            </span>
                            {isTopResult && (
                              <span className="text-[8px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/25 font-bold uppercase tracking-wider shrink-0">
                                Best Match
                              </span>
                            )}
                            {label && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center gap-1">
                                <PlaceTypeIcon type={item.type} cls={item.class} />
                                {label}
                              </span>
                            )}
                          </div>
                          <span className={`text-[11px] truncate mt-0.5 ${isSelected ? "text-blue-500/70 dark:text-blue-300/60" : "text-slate-400 dark:text-slate-500"}`}>
                            {item.region ? `${item.region}, ` : ""}{item.country}
                          </span>
                        </div>

                        {/* Right side: confidence + coords */}
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          {conf !== undefined && (
                            <span className={`text-[9px] px-1.5 py-0.5 rounded border font-bold ${confidenceBadgeClass(conf)}`}>
                              {conf}%
                            </span>
                          )}
                          <span className={`text-[9px] font-mono ${isSelected ? "text-blue-400" : "text-slate-400 dark:text-slate-600"}`}>
                            {item.lat.toFixed(3)}, {item.lon.toFixed(3)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Footer hint */}
              {!isTypingLoading && suggestions.length > 0 && (
                <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 mt-1">
                  <p className="text-[9px] text-slate-400/60 dark:text-slate-600 text-center">
                    ↑↓ Navigate · Enter Select · Esc Close · Weather locked to exact coordinates
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
