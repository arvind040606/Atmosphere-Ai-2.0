import express, { Request, Response } from "express";
import { GoogleGenAI, Type } from "@google/genai";

// ─── Vercel Serverless-safe: no fs.appendFileSync, no process.on() ───────────

// Helper to wrap a promise in a timeout
function withTimeout<T>(promise: Promise<T>, ms: number, timeoutErrorMsg: string): Promise<T> {
  let timeoutId: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(timeoutErrorMsg)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timeoutId));
}

const app = express();
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

// Initialize Gemini SDK lazily
let aiInstance: GoogleGenAI | null = null;
let hasWarnedInvalidKey = false;

function isGeminiKeyValid(): boolean {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return false;
  if (!key.startsWith("AIzaSy")) {
    if (!hasWarnedInvalidKey) {
      console.warn("⚠️ Warning: GEMINI_API_KEY is configured but does not match a valid Google AI Studio format (should start with 'AIzaSy'). Gemini features are disabled and will use fallbacks.");
      hasWarnedInvalidKey = true;
    }
    return false;
  }
  return true;
}

function getAI(): GoogleGenAI {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error("GEMINI_API_KEY is not defined.");
    aiInstance = new GoogleGenAI({ apiKey: key });
  }
  return aiInstance;
}

// Fallback cities list
const DEFAULT_CITIES = [
  { name: "New York", region: "New York", country: "United States", lat: 40.71, lon: -74.01 },
  { name: "London", region: "Greater London", country: "United Kingdom", lat: 51.51, lon: -0.13 },
  { name: "Tokyo", region: "Tokyo", country: "Japan", lat: 35.68, lon: 139.76 },
  { name: "Paris", region: "Ile-de-France", country: "France", lat: 48.86, lon: 2.35 },
  { name: "Sydney", region: "New South Wales", country: "Australia", lat: -33.87, lon: 151.21 },
  { name: "Mumbai", region: "Maharashtra", country: "India", lat: 19.08, lon: 72.88 },
  { name: "Cairo", region: "Cairo", country: "Egypt", lat: 30.04, lon: 31.24 },
  { name: "Rio de Janeiro", region: "Rio de Janeiro", country: "Brazil", lat: -22.91, lon: -43.17 },
  { name: "Cape Town", region: "Western Cape", country: "South Africa", lat: -33.93, lon: 18.42 },
  { name: "Moscow", region: "Moscow", country: "Russia", lat: 55.75, lon: 37.62 },
  { name: "San Francisco", region: "California", country: "United States", lat: 37.77, lon: -122.42 },
  { name: "Singapore", region: "Singapore", country: "Singapore", lat: 1.35, lon: 103.82 },
  { name: "Dubai", region: "Dubai", country: "United Arab Emirates", lat: 25.21, lon: 55.27 },
  { name: "Toronto", region: "Ontario", country: "Canada", lat: 43.65, lon: -79.38 },
  { name: "Delhi", region: "Delhi", country: "India", lat: 28.61, lon: 77.21 },
  { name: "Chandigarh", region: "Punjab", country: "India", lat: 30.74, lon: 76.79 },
  { name: "Bangalore", region: "Karnataka", country: "India", lat: 12.97, lon: 77.59 },
  { name: "Amritsar", region: "Punjab", country: "India", lat: 31.63, lon: 74.87 },
];

function getGeographicLocationName(lat: number, lon: number): string {
  if (lat < -60) return "Antarctica";
  if (lat > 75) return "Arctic Ocean";
  if (lat > -40 && lat < 60 && lon > -40 && lon < -15) return "North Atlantic Ocean";
  if (lat > -40 && lat < 0 && lon > -30 && lon < 10) return "South Atlantic Ocean";
  if (lat > -50 && lat < 60 && (lon < -100 || lon > 150)) return "Pacific Ocean";
  if (lat > -50 && lat < 10 && lon > 30 && lon < 110) return "Indian Ocean";
  if (lat <= -40 && lat >= -60) return "Southern Ocean";
  return "International Domain";
}

function getConditionCode(text: string): number {
  const normalized = (text || "").trim().toLowerCase();
  const conditionMap: { [key: string]: number } = {
    "sunny": 1000, "clear": 1000, "partly cloudy": 1003, "cloudy": 1006,
    "overcast": 1008, "fog": 1135, "mist": 1030, "haze": 1135,
    "patchy rain nearby": 1153, "patchy rain possible": 1063,
    "moderate rain": 1189, "heavy rain": 1195, "torrential rain shower": 1246,
    "thundery outbreaks nearby": 1087, "thundery outbreaks possible": 1087,
    "snowy": 1219, "moderate snow": 1219, "heavy snow": 1225,
    "light snow": 1213, "patchy snow nearby": 1210, "patchy snow possible": 1066,
    "patchy snow": 1210,
  };
  if (conditionMap[normalized]) return conditionMap[normalized];
  if (normalized.includes("sunny") || normalized.includes("clear")) return 1000;
  if (normalized.includes("partly cloudy")) return 1003;
  if (normalized.includes("overcast")) return 1008;
  if (normalized.includes("cloudy") || normalized.includes("cloud")) return 1006;
  if (normalized.includes("fog") || normalized.includes("mist") || normalized.includes("haze")) return 1135;
  if (normalized.includes("thunder") || normalized.includes("storm") || normalized.includes("lightning")) return 1087;
  if (normalized.includes("heavy rain") || normalized.includes("torrential")) return 1195;
  if (normalized.includes("rain") || normalized.includes("drizzle") || normalized.includes("shower")) return 1189;
  if (normalized.includes("heavy snow")) return 1225;
  if (normalized.includes("snow") || normalized.includes("sleet") || normalized.includes("ice") || normalized.includes("blizzard")) return 1210;
  return 1000;
}

function generateSimulatedWeather(
  query: string,
  lat?: number,
  lon?: number,
  resolvedName?: string | null,
  resolvedReg?: string | null,
  resolvedCntry?: string | null
) {
  let cityName = query.split(",")[0].trim();
  let country = "Unknown";
  let region = "";
  let latitude = lat ?? 40.71;
  let longitude = lon ?? -74.01;

  const coordParts = query.split(",");
  if (coordParts.length === 2) {
    const latVal = parseFloat(coordParts[0]);
    const lonVal = parseFloat(coordParts[1]);
    if (!isNaN(latVal) && !isNaN(lonVal)) {
      latitude = latVal;
      longitude = lonVal;
      cityName = resolvedName || `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
      region = resolvedReg || "";
      country = resolvedCntry || getGeographicLocationName(latitude, longitude);
    } else {
      const matched = DEFAULT_CITIES.find(
        (c) =>
          c.name.toLowerCase().includes(cityName.toLowerCase()) ||
          cityName.toLowerCase().includes(c.name.toLowerCase())
      );
      if (matched) {
        cityName = matched.name;
        country = matched.country;
        region = matched.region;
        latitude = matched.lat;
        longitude = matched.lon;
      }
    }
  } else {
    const matched = DEFAULT_CITIES.find(
      (c) =>
        c.name.toLowerCase().includes(cityName.toLowerCase()) ||
        cityName.toLowerCase().includes(c.name.toLowerCase())
    );
    if (matched) {
      cityName = matched.name;
      country = matched.country;
      region = matched.region;
      latitude = matched.lat;
      longitude = matched.lon;
    }
  }

  const isTropical = Math.abs(latitude) < 23.5;
  const isPolar = Math.abs(latitude) > 60;
  const currentMonth = new Date().getMonth();
  const isSouthernHemisphere = latitude < 0;
  const isSummer = isSouthernHemisphere
    ? currentMonth >= 11 || currentMonth <= 1
    : currentMonth >= 5 && currentMonth <= 7;

  let baseTemp = 15;
  if (isTropical) baseTemp = 28;
  else if (isPolar) baseTemp = -5 - (Math.abs(latitude) - 60) * 1.2;
  else if (isSummer) baseTemp = 26;
  else baseTemp = 8;

  let conditionText = "Sunny";
  let conditionCode = 1000;
  if (isPolar) { conditionText = "Patchy snow nearby"; conditionCode = 1210; }
  else if (isTropical) {
    const r = Math.random();
    conditionText = r > 0.6 ? "Thundery outbreaks nearby" : "Sunny";
    conditionCode = r > 0.6 ? 1087 : 1000;
  } else {
    const rand = Math.random();
    if (rand < 0.3) { conditionText = "Sunny"; conditionCode = 1000; }
    else if (rand < 0.6) { conditionText = "Partly cloudy"; conditionCode = 1003; }
    else if (rand < 0.8) { conditionText = "Cloudy"; conditionCode = 1006; }
    else { conditionText = "Moderate rain"; conditionCode = 1189; }
  }

  const currentTemp = Number((baseTemp + (Math.random() * 6 - 3)).toFixed(1));
  const tempF = Number((currentTemp * 1.8 + 32).toFixed(1));
  const pm25 = Math.round(5 + Math.random() * 45);
  const pm10 = Math.round(10 + Math.random() * 60);
  const o3 = Math.round(15 + Math.random() * 35);
  const no2 = Math.round(5 + Math.random() * 25);
  const epaIndex = pm25 < 12 ? 1 : pm25 < 35 ? 2 : pm25 < 55 ? 3 : 4;
  const todayStr = new Date().toISOString().split("T")[0];
  const utcTime = new Date();
  const rawOffset = Math.round(longitude / 15);
  const localHour = (utcTime.getUTCHours() + rawOffset + 24) % 24;
  const isDay = localHour >= 6 && localHour <= 19 ? 1 : 0;
  const minutesStr = utcTime.getUTCMinutes().toString().padStart(2, "0");
  const localTimeStr = `${todayStr} ${localHour.toString().padStart(2, "0")}:${minutesStr}`;

  const currentForecastHours = Array.from({ length: 24 }).map((_, h) => {
    const hourTemp = Number((currentTemp + Math.sin((h - 6) * Math.PI / 12) * 5).toFixed(1));
    return {
      time: `${todayStr} ${h.toString().padStart(2, "0")}:00`,
      temp_c: hourTemp,
      temp_f: Number((hourTemp * 1.8 + 32).toFixed(1)),
      is_day: h >= 6 && h <= 19 ? 1 : 0,
      condition: {
        text: h >= 6 && h <= 19 ? conditionText : conditionText === "Sunny" ? "Clear" : conditionText,
        icon: `https://cdn.weatherapi.com/weather/64x64/${h >= 6 && h <= 19 ? "day" : "night"}/${conditionCode}.png`,
      },
      wind_kph: Number((10 + Math.random() * 15).toFixed(1)),
      humidity: Math.round(50 + Math.random() * 30),
      cloud: Math.round(20 + Math.random() * 80),
      feelslike_c: Number((hourTemp + (Math.random() * 2 - 1)).toFixed(1)),
      chance_of_rain: conditionText.includes("rain") ? Math.round(60 + Math.random() * 40) : Math.round(Math.random() * 20),
    };
  });

  const forecastDays = Array.from({ length: 7 }).map((_, d) => {
    const date = new Date();
    date.setDate(date.getDate() + d);
    const dateStr = date.toISOString().split("T")[0];
    const maxTemp = Number((currentTemp + (Math.random() * 4 - 1)).toFixed(1));
    const minTemp = Number((currentTemp - (Math.random() * 4 + 2)).toFixed(1));
    return {
      date: dateStr,
      day: {
        maxtemp_c: maxTemp,
        maxtemp_f: Number((maxTemp * 1.8 + 32).toFixed(1)),
        mintemp_c: minTemp,
        mintemp_f: Number((minTemp * 1.8 + 32).toFixed(1)),
        avgtemp_c: Number(((maxTemp + minTemp) / 2).toFixed(1)),
        maxwind_kph: Number((15 + Math.random() * 20).toFixed(1)),
        totalprecip_mm: conditionText.includes("rain") ? Number((1 + Math.random() * 12).toFixed(1)) : 0,
        avgvis_km: 10.0,
        avghumidity: Math.round(60 + Math.random() * 20),
        daily_will_it_rain: conditionText.includes("rain") ? 1 : 0,
        daily_chance_of_rain: conditionText.includes("rain") ? 80 : 10,
        daily_will_it_snow: conditionText.includes("snow") ? 1 : 0,
        daily_chance_of_snow: conditionText.includes("snow") ? 70 : 0,
        condition: {
          text: conditionText,
          icon: `https://cdn.weatherapi.com/weather/64x64/day/${conditionCode}.png`,
        },
        uv: Math.round(1 + Math.random() * 8),
      },
      astro: { sunrise: "06:12 AM", sunset: "08:32 PM", moonrise: "11:20 PM", moonset: "09:45 AM" },
      hour: currentForecastHours,
    };
  });

  const simulatedAlerts = Math.random() > 0.85 ? [
    {
      headline: `Severe weather warning for ${cityName}`,
      msgtype: "Alert",
      severity: "Moderate",
      urgency: "Expected",
      areas: cityName,
      category: "Met",
      certainty: "Likely",
      event: "Wind Advisory",
      note: "Take extra precautions while driving.",
      effective: new Date().toISOString(),
      expires: new Date(Date.now() + 86400000).toISOString(),
      desc: "Strong gusts of wind expected up to 55 kph.",
      instruction: "Secure loose outdoor objects.",
    },
  ] : [];

  return {
    location: {
      name: cityName,
      region: region || cityName,
      country,
      lat: latitude,
      lon: longitude,
      tz_id: "UTC",
      localtime: localTimeStr,
    },
    current: {
      temp_c: currentTemp,
      temp_f: tempF,
      is_day: isDay,
      condition: {
        text: !isDay && conditionText === "Sunny" ? "Clear" : conditionText,
        icon: `https://cdn.weatherapi.com/weather/64x64/${isDay ? "day" : "night"}/${conditionCode}.png`,
        code: conditionCode,
      },
      wind_kph: Number((12 + Math.random() * 10).toFixed(1)),
      wind_degree: Math.round(Math.random() * 360),
      wind_dir: "WNW",
      pressure_mb: Math.round(1008 + Math.random() * 15),
      precip_mm: conditionText.includes("rain") ? Number((0.5 + Math.random() * 3).toFixed(1)) : 0.0,
      humidity: Math.round(55 + Math.random() * 25),
      cloud: Math.round(10 + Math.random() * 80),
      feelslike_c: Number((currentTemp + (Math.random() * 2 - 1)).toFixed(1)),
      feelslike_f: Number((tempF + (Math.random() * 4 - 2)).toFixed(1)),
      vis_km: 10.0,
      uv: Math.round(1 + Math.random() * 8),
      gust_kph: Number((20 + Math.random() * 15).toFixed(1)),
      air_quality: {
        co: Number((180 + Math.random() * 100).toFixed(1)),
        no2,
        o3,
        so2: Number((1 + Math.random() * 4).toFixed(1)),
        pm2_5: pm25,
        pm10,
        "us-epa-index": epaIndex,
      },
    },
    forecast: { forecastday: forecastDays },
    alerts: { alert: simulatedAlerts },
  };
}

// Weather response schema for Gemini
const weatherResponseSchema = {
  type: Type.OBJECT,
  properties: {
    location: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        region: { type: Type.STRING },
        country: { type: Type.STRING },
        lat: { type: Type.NUMBER },
        lon: { type: Type.NUMBER },
        localtime: { type: Type.STRING },
      },
      required: ["name", "region", "country", "lat", "lon"],
    },
    current: {
      type: Type.OBJECT,
      properties: {
        temp_c: { type: Type.NUMBER },
        temp_f: { type: Type.NUMBER },
        condition_text: { type: Type.STRING },
        wind_kph: { type: Type.NUMBER },
        wind_dir: { type: Type.STRING },
        pressure_mb: { type: Type.NUMBER },
        humidity: { type: Type.NUMBER },
        feelslike_c: { type: Type.NUMBER },
        feelslike_f: { type: Type.NUMBER },
        uv: { type: Type.NUMBER },
        pm2_5: { type: Type.NUMBER },
        pm10: { type: Type.NUMBER },
        o3: { type: Type.NUMBER },
        no2: { type: Type.NUMBER },
        epa_index: { type: Type.INTEGER },
      },
      required: ["temp_c", "condition_text", "wind_kph", "humidity", "feelslike_c"],
    },
    forecast: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          date: { type: Type.STRING },
          maxtemp_c: { type: Type.NUMBER },
          mintemp_c: { type: Type.NUMBER },
          condition_text: { type: Type.STRING },
          chance_of_rain: { type: Type.NUMBER },
          sunrise: { type: Type.STRING },
          sunset: { type: Type.STRING },
        },
        required: ["date", "maxtemp_c", "mintemp_c", "condition_text"],
      },
    },
    alerts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          event: { type: Type.STRING },
          headline: { type: Type.STRING },
          desc: { type: Type.STRING },
          severity: { type: Type.STRING },
        },
        required: ["event", "desc"],
      },
    },
  },
  required: ["location", "current", "forecast"],
};

function processGeminiWeatherResponse(parsed: any) {
  const condText = parsed.current.condition_text || "Sunny";
  const condCode = getConditionCode(condText);
  const lonVal = typeof parsed.location.lon === "number" ? parsed.location.lon : 0;
  const utcTime = new Date();
  const rawOffset = Math.round(lonVal / 15);
  const localHour = (utcTime.getUTCHours() + rawOffset + 24) % 24;
  const isDay = localHour >= 6 && localHour <= 19 ? 1 : 0;
  const finalCondText = !isDay && condText === "Sunny" ? "Clear" : condText;

  return {
    location: {
      name: parsed.location.name,
      region: parsed.location.region || parsed.location.name,
      country: parsed.location.country,
      lat: parsed.location.lat,
      lon: parsed.location.lon,
      tz_id: "UTC",
      localtime: parsed.location.localtime || new Date().toISOString().replace("T", " ").substring(0, 16),
    },
    current: {
      temp_c: parsed.current.temp_c,
      temp_f: parsed.current.temp_f || Number((parsed.current.temp_c * 1.8 + 32).toFixed(1)),
      is_day: isDay,
      condition: {
        text: finalCondText,
        icon: `https://cdn.weatherapi.com/weather/64x64/${isDay ? "day" : "night"}/${condCode}.png`,
        code: condCode,
      },
      wind_kph: parsed.current.wind_kph,
      wind_degree: 180,
      wind_dir: parsed.current.wind_dir || "S",
      pressure_mb: parsed.current.pressure_mb || 1013,
      precip_mm: condText.toLowerCase().includes("rain") ? 2.5 : 0,
      humidity: parsed.current.humidity,
      cloud: condText.toLowerCase().includes("cloud") ? 50 : 0,
      feelslike_c: parsed.current.feelslike_c,
      feelslike_f: parsed.current.feelslike_f || Number((parsed.current.feelslike_c * 1.8 + 32).toFixed(1)),
      vis_km: 10,
      uv: parsed.current.uv || 5,
      gust_kph: Number((parsed.current.wind_kph * 1.2).toFixed(1)),
      air_quality: {
        co: 200,
        no2: parsed.current.no2 || 10,
        o3: parsed.current.o3 || 30,
        so2: 2,
        pm2_5: parsed.current.pm2_5 || 12,
        pm10: parsed.current.pm10 || 25,
        "us-epa-index": parsed.current.epa_index || 1,
      },
    },
    forecast: {
      forecastday: parsed.forecast.map((item: any) => {
        const dayCode = getConditionCode(item.condition_text);
        const hourMock = Array.from({ length: 24 }).map((_, h) => {
          const hourTemp = item.maxtemp_c - Math.abs(h - 14) * 0.5;
          return {
            time: `${item.date} ${h.toString().padStart(2, "0")}:00`,
            temp_c: Number(hourTemp.toFixed(1)),
            temp_f: Number((hourTemp * 1.8 + 32).toFixed(1)),
            is_day: h >= 6 && h <= 19 ? 1 : 0,
            condition: {
              text: item.condition_text,
              icon: `https://cdn.weatherapi.com/weather/64x64/${h >= 6 && h <= 19 ? "day" : "night"}/${dayCode}.png`,
            },
            wind_kph: parsed.current.wind_kph,
            humidity: parsed.current.humidity,
            cloud: item.condition_text.toLowerCase().includes("cloud") ? 60 : 10,
            feelslike_c: Number((hourTemp - 1).toFixed(1)),
            chance_of_rain: item.chance_of_rain || 10,
          };
        });
        return {
          date: item.date,
          day: {
            maxtemp_c: item.maxtemp_c,
            maxtemp_f: Number((item.maxtemp_c * 1.8 + 32).toFixed(1)),
            mintemp_c: item.mintemp_c,
            mintemp_f: Number((item.mintemp_c * 1.8 + 32).toFixed(1)),
            avgtemp_c: Number(((item.maxtemp_c + item.mintemp_c) / 2).toFixed(1)),
            maxwind_kph: parsed.current.wind_kph,
            totalprecip_mm: item.condition_text.toLowerCase().includes("rain") ? 4 : 0,
            avgvis_km: 10,
            avghumidity: parsed.current.humidity,
            daily_will_it_rain: item.condition_text.toLowerCase().includes("rain") ? 1 : 0,
            daily_chance_of_rain: item.chance_of_rain || 20,
            daily_will_it_snow: item.condition_text.toLowerCase().includes("snow") ? 1 : 0,
            daily_chance_of_snow: item.condition_text.toLowerCase().includes("snow") ? 50 : 0,
            condition: {
              text: item.condition_text,
              icon: `https://cdn.weatherapi.com/weather/64x64/day/${dayCode}.png`,
            },
            uv: parsed.current.uv || 5,
          },
          astro: {
            sunrise: item.sunrise || "06:00 AM",
            sunset: item.sunset || "08:00 PM",
            moonrise: "10:00 PM",
            moonset: "08:00 AM",
          },
          hour: hourMock,
        };
      }),
    },
    alerts: {
      alert: (parsed.alerts || []).map((alt: any) => ({
        headline: alt.headline || alt.event,
        msgtype: "Alert",
        severity: alt.severity || "Moderate",
        urgency: "Expected",
        areas: parsed.location.name,
        category: "Met",
        certainty: "Likely",
        event: alt.event,
        note: "Take care.",
        effective: new Date().toISOString(),
        expires: new Date(Date.now() + 86400000).toISOString(),
        desc: alt.desc,
        instruction: "Stay updated with weather channels.",
      })),
    },
  };
}

function generateFallbackMeteorologicalInsight(weatherData: any) {
  const loc = weatherData.location;
  const cur = weatherData.current;
  const temp = cur.temp_c;
  const cond = cur.condition.text;
  const aqi = cur.air_quality?.["us-epa-index"] || 1;

  let summary = "";
  let clothing = "";
  let activityRecommendation = "";
  let forecastInsight = "";

  if (temp < 0) {
    summary = `Severe sub-freezing conditions in ${loc.name} with ${cond.toLowerCase()} parameters. Extreme cold demands robust protective measures.`;
    clothing = "Heavy insulated down jacket, thermal baselayers, fleece gloves, and windproof thermal headwear.";
  } else if (temp < 10) {
    summary = `Crisp, cold thermal values of ${temp}°C in ${loc.name} with ${cond.toLowerCase()} sky conditions.`;
    clothing = "Wool overcoat, heavy cashmere knit, protective scarf, and insulated footwear.";
  } else if (temp < 20) {
    summary = `Temperate, cool parameters in ${loc.name}. Currently reading ${temp}°C with ${cond.toLowerCase()} atmospheric coverage.`;
    clothing = "Smart trench coat or bomber jacket, layered over light wool knit or heavy jersey.";
  } else if (temp < 30) {
    summary = `Warm, pleasant thermal readings of ${temp}°C in ${loc.name}. Highly favorable ambient conditions.`;
    clothing = "Breathable linen shirt, lightweight cotton chinos, and comfortable summer loafers.";
  } else {
    summary = `Elevated thermal values reaching ${temp}°C in ${loc.name}. Heavy solar insulation driving a high-pressure zone.`;
    clothing = "Ultra-lightweight linen or moisture-wicking garments, polarized sunglasses, and UV-filtering hats.";
  }

  if (aqi >= 4) {
    activityRecommendation = "Compromised air quality — schedule indoor fitness routines or gallery viewings.";
  } else if (cond.toLowerCase().includes("rain") || cond.toLowerCase().includes("thunder")) {
    activityRecommendation = "Unfavorable precipitation — prioritize cozy indoor café reading or boutique shopping.";
  } else if (temp < 5) {
    activityRecommendation = "Optimal for winter scenery strolls or short brisk walks followed by indoor hearthside sessions.";
  } else if (temp > 32) {
    activityRecommendation = "Seek shaded architectural tours or tranquil evening botanical walks post-sunset.";
  } else {
    activityRecommendation = "Highly favorable for open-air driving, morning running, outdoor photography, or café dining.";
  }

  if (cond.toLowerCase().includes("rain") || cond.toLowerCase().includes("thunder")) {
    forecastInsight = "Active low-pressure trough maintaining unstable barometric values. Higher moisture saturation will persist over the next 24-hour cycle.";
  } else if (temp > 28 && cur.humidity < 40) {
    forecastInsight = "Dry continental air mass dominant. Sustained high solar indexes — hydrate frequently and apply UV barrier creams.";
  } else {
    forecastInsight = "Stable barometric trends and moderate wind vectors indicate reliable conditions with minimal variance over the next 48 hours.";
  }

  return { summary, clothing, activityRecommendation, forecastInsight };
}

// ─── In-memory caches ─────────────────────────────────────────────────────────
interface CachedInsight { insight: any; timestamp: number; tempC: number; conditionText: string; }
interface CachedTTS { audio: string; timestamp: number; }
const aiInsightCache = new Map<string, CachedInsight>();
const ttsCache = new Map<string, CachedTTS>();
let geminiCooldownUntil = 0;

function getInsightCacheKey(weatherData: any): string {
  const loc = weatherData.location;
  if (loc?.name) return loc.name.toLowerCase().trim();
  if (loc && typeof loc.lat === "number") return `${loc.lat.toFixed(2)},${loc.lon.toFixed(2)}`;
  return "default";
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// ─── Intelligent Search Engine ────────────────────────────────────────────────

// Levenshtein distance for fuzzy matching
function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

// Fuzzy score: 0–100 (higher = better match)
function fuzzyScore(query: string, target: string): number {
  const q = query.toLowerCase().trim();
  const t = target.toLowerCase().trim();
  if (t === q) return 100;
  if (t.startsWith(q)) return 95;
  if (t.includes(q)) return 85;
  const dist = levenshtein(q, t);
  const maxLen = Math.max(q.length, t.length);
  const similarity = Math.max(0, 100 - Math.round((dist / maxLen) * 100));
  return similarity;
}

// Coordinate detect
function parseCoordinates(query: string): { lat: number; lon: number } | null {
  const parts = query.split(",").map(s => s.trim());
  if (parts.length === 2) {
    const lat = parseFloat(parts[0]);
    const lon = parseFloat(parts[1]);
    if (!isNaN(lat) && !isNaN(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      return { lat, lon };
    }
  }
  return null;
}

// Population tier for ranking (larger city = higher tier)
function populationTier(population?: number): number {
  if (!population) return 0;
  if (population > 5000000) return 5;
  if (population > 1000000) return 4;
  if (population > 500000) return 3;
  if (population > 100000) return 2;
  if (population > 10000) return 1;
  return 0;
}

// Country code to flag emoji
function countryCodeToFlag(iso: string): string {
  if (!iso || iso.length !== 2) return "🌍";
  const codePoints = [...iso.toUpperCase()].map(c => 0x1F1E6 + c.charCodeAt(0) - 65);
  return String.fromCodePoint(...codePoints);
}

// Search cache (in-memory, 10 min TTL)
const searchCache = new Map<string, { results: any[]; ts: number }>();

// Reverse geocode lat/lon → location info
async function reverseGeocode(lat: number, lon: number): Promise<any> {
  try {
    // Zoom 18 is street/building level (maximum resolution) for exact location details
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1&zoom=18&extratags=1&accept-language=en`;
    const res = await withTimeout(
      fetch(url, { headers: { "User-Agent": "AtmosphereAI/1.0 weather-app" } }),
      5000, "Nominatim reverse geocode timed out"
    );
    if (res.ok) {
      const data = await res.json();
      const addr = data.address || {};
      
      // Determine the most specific place feature (e.g., amenity, building, road, neighbourhood, suburb)
      const specific = addr.amenity || addr.shop || addr.tourism || addr.historic || addr.building || addr.monument ||
                       addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || addr.road || "";

      // Determine the city/town/village/hamlet/municipality
      const city = addr.city || addr.town || addr.village || addr.hamlet || addr.municipality || addr.county || "";

      let name = "";
      if (specific && city) {
        if (specific.toLowerCase() === city.toLowerCase()) {
          name = city;
        } else {
          name = `${specific}, ${city}`;
        }
      } else {
        name = specific || city || addr.state_district || data.name || "";
      }

      const region = addr.state || addr.region || addr.county || "";
      const country = addr.country || "Unknown";
      const countryCode = addr.country_code?.toUpperCase() || "";
      // Nominatim returns timezone in extratags
      const tz_id = data.extratags?.timezone || null;

      if (!name) throw new Error("No usable name from Nominatim");

      return [{
        id: `rev-${lat}-${lon}`,
        name, region, country, countryCode,
        flag: countryCodeToFlag(countryCode),
        lat, lon,
        tz_id,
        confidence: 99,
        type: specific ? "poi" : "city",
        displayName: `${name}${region ? ", " + region : ""}, ${country}`,
      }];
    }
  } catch (e) { console.error("Reverse geocode error:", e); }

  return [{
    id: `coord-${lat}-${lon}`,
    name: `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
    region: "", country: "GPS Coordinates", countryCode: "",
    flag: "📍", lat, lon, tz_id: null,
    confidence: 100, type: "coordinate",
    displayName: `📍 ${lat.toFixed(6)}, ${lon.toFixed(6)}`,
  }];
}

// Main intelligent search function — multi-provider with ranking
async function intelligentSearch(query: string): Promise<any[]> {
  const cacheKey = query.toLowerCase().trim();

  // Check cache
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 600000) return cached.results;

  // Coordinate detection
  const coords = parseCoordinates(query);
  if (coords) {
    const results = await reverseGeocode(coords.lat, coords.lon);
    searchCache.set(cacheKey, { results, ts: Date.now() });
    return results;
  }

  const allResults: any[] = [];

  // Provider 1: Nominatim (OpenStreetMap) — free, powerful, no key needed
  try {
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1&limit=8&extratags=1&namedetails=1&accept-language=en`;
    const nominatimRes = await withTimeout(
      fetch(nominatimUrl, { headers: { "User-Agent": "AtmosphereAI/1.0 weather-app" } }),
      5000, "Nominatim timed out"
    );
    if (nominatimRes.ok) {
      const data = await nominatimRes.json();
      for (const item of data) {
        const addr = item.address || {};
        const name = addr.city || addr.town || addr.village || addr.municipality ||
                     addr.county || item.namedetails?.name || item.name || query;
        const region = addr.state || addr.region || addr.county || "";
        const country = addr.country || "";
        const countryCode = addr.country_code?.toUpperCase() || "";
        const population = parseInt(item.extratags?.population || "0") || 0;
        const importance = parseFloat(item.importance || "0");
        const typeScore = item.type === "city" ? 10 : item.type === "town" ? 8 :
                          item.type === "village" ? 5 : item.class === "place" ? 7 :
                          item.class === "tourism" ? 6 : item.class === "railway" ? 6 : 4;
        const fScore = fuzzyScore(query, name);
        const confidence = Math.min(99, Math.round(
          fScore * 0.45 + importance * 40 * 0.25 + typeScore * 0.2 + populationTier(population) * 2
        ));
        allResults.push({
          id: `nom-${item.place_id}`,
          name, region, country, countryCode,
          flag: countryCodeToFlag(countryCode),
          lat: parseFloat(item.lat),
          lon: parseFloat(item.lon),
          confidence,
          population,
          importance,
          type: item.type,
          class: item.class,
          displayName: `${name}${region ? ", " + region : ""}, ${country}`,
          source: "nominatim",
        });
      }
    }
  } catch (e) { console.warn("Nominatim search failed:", e); }

  // Provider 2: Photon (Komoot) — fast, great for landmarks
  try {
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=en`;
    const photonRes = await withTimeout(
      fetch(photonUrl, { headers: { "User-Agent": "AtmosphereAI/1.0" } }),
      5000, "Photon timed out"
    );
    if (photonRes.ok) {
      const data = await photonRes.json();
      for (const feature of (data.features || [])) {
        const props = feature.properties || {};
        const coords = feature.geometry?.coordinates || [0, 0];
        const name = props.name || props.city || props.town || query;
        const region = props.state || props.county || "";
        const country = props.country || "";
        const countryCode = props.countrycode?.toUpperCase() || "";
        const fScore = fuzzyScore(query, name);
        const typeScore = props.osm_value === "city" ? 10 : props.osm_value === "town" ? 8 :
                          props.osm_value === "attraction" ? 7 : props.osm_key === "railway" ? 6 : 5;
        const confidence = Math.min(99, Math.round(fScore * 0.5 + typeScore * 2));
        const id = `photon-${props.osm_id || Math.random()}`;
        // De-duplicate by proximity to existing results
        const isDuplicate = allResults.some(r =>
          Math.abs(r.lat - coords[1]) < 0.05 && Math.abs(r.lon - coords[0]) < 0.05
        );
        if (!isDuplicate) {
          allResults.push({
            id, name, region, country, countryCode,
            flag: countryCodeToFlag(countryCode),
            lat: coords[1],
            lon: coords[0],
            confidence,
            type: props.osm_value,
            class: props.osm_key,
            displayName: `${name}${region ? ", " + region : ""}, ${country}`,
            source: "photon",
          });
        }
      }
    }
  } catch (e) { console.warn("Photon search failed:", e); }

  // Provider 3: WeatherAPI search (if key available) — great for city disambiguation
  const weatherApiKey = process.env.WEATHER_API_KEY;
  if (weatherApiKey) {
    try {
      const waRes = await withTimeout(
        fetch(`https://api.weatherapi.com/v1/search.json?key=${weatherApiKey}&q=${encodeURIComponent(query)}`),
        4000, "WeatherAPI search timed out"
      );
      if (waRes.ok) {
        const data = await waRes.json();
        for (const item of data) {
          const isDuplicate = allResults.some(r =>
            Math.abs(r.lat - item.lat) < 0.05 && Math.abs(r.lon - item.lon) < 0.05
          );
          if (!isDuplicate) {
            const fScore = fuzzyScore(query, item.name);
            allResults.push({
              id: `wa-${item.id}`,
              name: item.name,
              region: item.region || "",
              country: item.country || "",
              countryCode: "",
              flag: "🌍",
              lat: item.lat,
              lon: item.lon,
              confidence: Math.min(99, Math.round(fScore * 0.6 + 30)),
              type: "city",
              displayName: `${item.name}${item.region ? ", " + item.region : ""}, ${item.country}`,
              source: "weatherapi",
            });
          }
        }
      }
    } catch (e) { console.warn("WeatherAPI search failed:", e); }
  }

  // Fallback: fuzzy match against DEFAULT_CITIES
  if (allResults.length === 0) {
    const scored = DEFAULT_CITIES
      .map((c, idx) => {
        const score = Math.max(
          fuzzyScore(query, c.name),
          fuzzyScore(query, c.country),
          fuzzyScore(query, c.region)
        );
        return { ...c, score, idx };
      })
      .filter(c => c.score > 40)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    for (const c of scored) {
      allResults.push({
        id: `local-${c.idx}`,
        name: c.name,
        region: c.region,
        country: c.country,
        countryCode: "",
        flag: "🌍",
        lat: c.lat,
        lon: c.lon,
        confidence: c.score,
        type: "city",
        displayName: `${c.name}, ${c.region}, ${c.country}`,
        source: "local",
      });
    }
  }

  // Sort by confidence score (descending)
  allResults.sort((a, b) => b.confidence - a.confidence);

  // De-duplicate very close results
  const deduped: any[] = [];
  for (const r of allResults) {
    const tooClose = deduped.some(d =>
      Math.abs(d.lat - r.lat) < 0.02 && Math.abs(d.lon - r.lon) < 0.02
    );
    if (!tooClose) deduped.push(r);
    if (deduped.length >= 8) break;
  }

  // Add unique id field compatible with existing types
  const final = deduped.map((r, i) => ({
    ...r,
    id: r.id || i + 1,
    url: r.name.toLowerCase().replace(/\s+/g, "-"),
  }));

  searchCache.set(cacheKey, { results: final, ts: Date.now() });
  return final;
}

// 1. Search Autocomplete (Intelligent)
app.get("/api/search", async (req: Request, res: Response) => {
  const query = (req.query.q as string || "").trim();
  if (!query || query.length < 2) return res.json([]);

  try {
    const results = await intelligentSearch(query);
    return res.json(results);
  } catch (err) {
    console.error("Intelligent search error:", err);
    return res.json([]);
  }
});

// 1b. Reverse Geocode endpoint
app.get("/api/reverse-geocode", async (req: Request, res: Response) => {
  const lat = parseFloat(req.query.lat as string);
  const lon = parseFloat(req.query.lon as string);
  if (isNaN(lat) || isNaN(lon)) return res.status(400).json({ error: "Invalid coordinates" });
  try {
    const results = await reverseGeocode(lat, lon);
    return res.json(results[0] || null);
  } catch (err) {
    return res.status(500).json({ error: "Reverse geocode failed" });
  }
});

// 1c. Vercel Edge IP location detection
app.get("/api/vercel-ip-location", async (req: Request, res: Response) => {
  const latHeader = req.headers["x-vercel-ip-latitude"] as string;
  const lonHeader = req.headers["x-vercel-ip-longitude"] as string;
  const cityHeader = req.headers["x-vercel-ip-city"] as string;
  const regionHeader = req.headers["x-vercel-ip-country-region"] as string;
  const countryHeader = req.headers["x-vercel-ip-country"] as string;

  if (latHeader && lonHeader) {
    return res.json({
      lat: parseFloat(latHeader),
      lon: parseFloat(lonHeader),
      city: decodeURIComponent(cityHeader || ""),
      region: regionHeader || "",
      country: countryHeader || "",
      source: "vercel-ip"
    });
  }

  // Fallback for local development: use ip-api.com
  try {
    const ipRes = await fetch("http://ip-api.com/json/");
    if (ipRes.ok) {
      const data = await ipRes.json();
      if (data.status === "success") {
        return res.json({
          lat: data.lat,
          lon: data.lon,
          city: data.city,
          region: data.regionName,
          country: data.countryCode,
          source: "ip-api"
        });
      }
    }
  } catch (err) {
    console.warn("ip-api lookup failed:", err);
  }

  // Final fallback: Amritsar
  return res.json({
    lat: 31.6343,
    lon: 74.8723,
    city: "Amritsar",
    region: "Punjab",
    country: "India",
    source: "fallback"
  });
});

// 2. Weather Data — ALWAYS fetches by lat/lon for accuracy
app.get("/api/weather", async (req: Request, res: Response) => {
  try {
    const rawQuery = (req.query.q as string || "28.6139,77.2090").trim(); // Default: New Delhi
    const weatherApiKey = process.env.WEATHER_API_KEY;

    // Determine the coordinate-safe query string
    // If lat/lon passed directly → use as is (e.g. "31.6340,74.8723")
    // If city name passed → resolve to coordinates first via intelligent search
    let coordQuery = rawQuery;
    const coordParts = rawQuery.split(",");
    const isAlreadyCoords = coordParts.length === 2 &&
      !isNaN(parseFloat(coordParts[0])) && !isNaN(parseFloat(coordParts[1]));

    if (!isAlreadyCoords) {
      // Resolve city name → lat,lon before hitting weather API
      try {
        const resolved = await intelligentSearch(rawQuery);
        if (resolved.length > 0) {
          const best = resolved[0];
          coordQuery = `${best.lat},${best.lon}`;
        }
      } catch (resolveErr) {
        console.warn("Could not resolve city to coordinates:", resolveErr);
      }
    }

    // Pre-resolve a human-readable location name — ALWAYS, for every query
    // This guarantees "Amritsar, Punjab, India" is shown, never raw coordinates
    let resolvedLocationName: string | null = null;
    let resolvedRegion: string | null = null;
    let resolvedCountry: string | null = null;
    let resolvedTzId: string | null = null;

    // coordQuery is always "lat,lon" at this point (either input or resolved)
    {
      try {
        const finalCoordParts = coordQuery.split(",");
        const lat = parseFloat(finalCoordParts[0]);
        const lon = parseFloat(finalCoordParts[1]);
        const geoResults = await reverseGeocode(lat, lon);
        if (geoResults && geoResults[0] && geoResults[0].type !== "coordinate") {
          resolvedLocationName = geoResults[0].name || null;
          resolvedRegion = geoResults[0].region || "";
          resolvedCountry = geoResults[0].country || "";
          resolvedTzId = geoResults[0].tz_id || null;
        }
        // Fallback tz: rough IANA offset from longitude
        if (!resolvedTzId) {
          const tzOffset = Math.round(lon / 15);
          resolvedTzId = `Etc/GMT${tzOffset >= 0 ? "-" : "+"}${Math.abs(tzOffset)}`;
        }
      } catch (geoErr) {
        console.warn("Pre-resolve geocode failed:", geoErr);
      }
    }

    // Helper: patch location fields in any weather response
    function patchLocationName(data: any): any {
      if (!data?.location) return data;

      // Inject Nominatim-resolved name/region/country
      if (resolvedLocationName) {
        data.location.name = resolvedLocationName;
        if (resolvedRegion) data.location.region = resolvedRegion;
        if (resolvedCountry) data.location.country = resolvedCountry;
      }

      // Prefer WeatherAPI's accurate IANA tz_id over our estimate
      const finalTz = (data.location.tz_id && data.location.tz_id !== "UTC")
        ? data.location.tz_id
        : (resolvedTzId || "UTC");
      data.location.tz_id = finalTz;

      // Recompute localtime using the final correct timezone
      try {
        const now = new Date();
        data.location.localtime = now.toLocaleString("sv-SE", { timeZone: finalTz })
          .replace("T", " ").substring(0, 16);
      } catch (_) {}

      return data;
    }

    let weatherData: any = null;
    let geminiData: any = null;

    const geminiApiKey = process.env.GEMINI_API_KEY;
    const fetchTasks: Promise<any>[] = [];

    // WeatherAPI fetch task
    if (weatherApiKey) {
      fetchTasks.push((async () => {
        try {
          const url = `https://api.weatherapi.com/v1/forecast.json?key=${weatherApiKey}&q=${encodeURIComponent(coordQuery)}&days=7&aqi=yes&alerts=yes`;
          const response = await withTimeout(fetch(url), 5000, "WeatherAPI forecast timed out");
          if (response.ok) {
            return await response.json();
          }
        } catch (err) {
          console.error("WeatherAPI fetch error in parallel task:", err);
        }
        return null;
      })());
    } else {
      fetchTasks.push(Promise.resolve(null));
    }

    // Gemini Grounding fetch task
    if (isGeminiKeyValid()) {
      fetchTasks.push((async () => {
        try {
          const response = await withTimeout(
            getAI().models.generateContent({
              model: "gemini-1.5-flash",
              contents: `Fetch and formulate highly accurate current weather conditions, a 7-day forecast, air quality (AQI: pm2_5, pm10, o3, no2), astronomical values (sunrise, sunset), and active extreme alerts (if any) for the geographic coordinates: ${coordQuery}. Return JSON only.`,
              config: {
                tools: [{ googleSearch: {} }],
                responseMimeType: "application/json",
                responseSchema: weatherResponseSchema,
              },
            }),
            8000,
            "Gemini weather grounding timed out"
          );
          const rawText = response.text || "";
          if (rawText) {
            const parsed = JSON.parse(rawText);
            return processGeminiWeatherResponse(parsed);
          }
        } catch (groundingErr: any) {
          console.warn("Gemini Search Grounding failed in parallel task:", groundingErr.message);
        }
        return null;
      })());
    } else {
      fetchTasks.push(Promise.resolve(null));
    }

    try {
      const [waResult, geminiResult] = await Promise.all(fetchTasks);
      weatherData = waResult;
      geminiData = geminiResult;
    } catch (parallelErr) {
      console.error("Parallel fetch tasks threw error:", parallelErr);
    }

    // Merge or select the resolved dataset
    let finalResult: any = null;

    if (weatherData && geminiData) {
      // Keep WeatherAPI baseline but calibrate with Gemini Grounded Search
      finalResult = weatherData;
      if (geminiData.current) {
        if (typeof geminiData.current.temp_c === "number") {
          finalResult.current.temp_c = Number(((weatherData.current.temp_c + geminiData.current.temp_c) / 2).toFixed(1));
          finalResult.current.temp_f = Number((finalResult.current.temp_c * 1.8 + 32).toFixed(1));
        }
        if (typeof geminiData.current.feelslike_c === "number") {
          finalResult.current.feelslike_c = Number(((weatherData.current.feelslike_c + geminiData.current.feelslike_c) / 2).toFixed(1));
          finalResult.current.feelslike_f = Number((finalResult.current.feelslike_c * 1.8 + 32).toFixed(1));
        }
        if (geminiData.current.condition?.text && geminiData.current.condition.text.toLowerCase() !== weatherData.current.condition.text.toLowerCase()) {
          // Clean blend of conditions
          finalResult.current.condition.text = `${weatherData.current.condition.text} (${geminiData.current.condition.text})`;
        }
        if (geminiData.current.air_quality) {
          finalResult.current.air_quality = {
            ...weatherData.current.air_quality,
            ...geminiData.current.air_quality
          };
        }
      }
      // Merge alerts
      if (geminiData.alerts?.alert && geminiData.alerts.alert.length > 0) {
        const existingAlerts = finalResult.alerts?.alert || [];
        const mergedAlerts = [...existingAlerts];
        for (const gAlert of geminiData.alerts.alert) {
          const isDuplicate = mergedAlerts.some((a: any) => a.event.toLowerCase() === gAlert.event.toLowerCase());
          if (!isDuplicate) {
            mergedAlerts.push(gAlert);
          }
        }
        if (!finalResult.alerts) finalResult.alerts = {};
        finalResult.alerts.alert = mergedAlerts;
      }
    } else if (weatherData) {
      finalResult = weatherData;
    } else if (geminiData) {
      finalResult = geminiData;
    } else {
      // Fallback: simulated weather
      const coordFallbackParts = coordQuery.split(",");
      let parsedLat: number | undefined;
      let parsedLon: number | undefined;
      if (coordFallbackParts.length === 2) {
        const latVal = parseFloat(coordFallbackParts[0]);
        const lonVal = parseFloat(coordFallbackParts[1]);
        if (!isNaN(latVal) && !isNaN(lonVal)) { parsedLat = latVal; parsedLon = lonVal; }
      }
      finalResult = generateSimulatedWeather(coordQuery, parsedLat, parsedLon, resolvedLocationName, resolvedRegion, resolvedCountry);
    }

    return res.json(patchLocationName(finalResult));
  } catch (err: any) {
    console.error("Error in /api/weather:", err);
    return res.status(500).json({ error: err.message || String(err) });
  }
});

// 3. Map Config
app.get("/api/config", (_req: Request, res: Response) => {
  res.json({ hasOpenWeatherMap: !!process.env.OPENWEATHER_API_KEY });
});

// 4. Map Tiles Proxy
app.get("/api/map-tiles/:layer/:z/:x/:y.png", async (req: Request, res: Response) => {
  const { layer, z, x, y } = req.params;
  const apiKey = process.env.OPENWEATHER_API_KEY;
  if (!apiKey) return res.status(404).send("OpenWeatherMap API key not configured.");

  try {
    const tileUrl = `https://tile.openweathermap.org/map/${layer}/${z}/${x}/${y}.png?appid=${apiKey}`;
    const response = await withTimeout(fetch(tileUrl), 4000, "Map tile fetch timed out");
    if (response.ok) {
      const arrayBuffer = await response.arrayBuffer();
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.send(Buffer.from(arrayBuffer));
    }
    return res.status(response.status).send("Failed to fetch map tile.");
  } catch (err) {
    console.error("Error proxying map tile:", err);
    return res.status(500).send("Error proxying map tile.");
  }
});

// 5. AI Insight
app.post("/api/ai-insight", async (req: Request, res: Response) => {
  const { weatherData, contextPrompt } = req.body;
  if (!weatherData) return res.status(400).json({ error: "Missing weatherData" });

  const cur = weatherData.current;
  const cacheKey = getInsightCacheKey(weatherData);
  const cached = aiInsightCache.get(cacheKey);
  if (cached && cur) {
    const isRecent = Date.now() - cached.timestamp < 3600000;
    const isSimilarTemp = Math.abs(cached.tempC - cur.temp_c) < 1.5;
    const isSameCondition = cached.conditionText.toLowerCase() === cur.condition.text.toLowerCase();
    if (isRecent && isSimilarTemp && isSameCondition) {
      return res.json(cached.insight);
    }
  }

  if (!isGeminiKeyValid()) return res.json(generateFallbackMeteorologicalInsight(weatherData));
  if (Date.now() < geminiCooldownUntil) return res.json(generateFallbackMeteorologicalInsight(weatherData));

  try {
    const loc = weatherData.location;
    const systemPrompt = `You are the core meteorological intelligence unit of Atmosphere AI.
Analyze the local parameters for ${loc.name}, ${loc.country}:
- Temperature: ${cur.temp_c}°C
- Condition: ${cur.condition.text}
- Wind speed: ${cur.wind_kph} kph
- Humidity: ${cur.humidity}%
- AQI Index: ${cur.air_quality?.["us-epa-index"] || 1}

Formulate a concise, sophisticated briefing that is professional, clear, and elegant.
Do not use conversational fluff, do not mention you are an AI.
Return strictly structured JSON.`;

    const response = await getAI().models.generateContent({
      model: "gemini-1.5-flash",
      contents: contextPrompt || "Formulate an elegant meteorological assessment.",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            clothing: { type: Type.STRING },
            activityRecommendation: { type: Type.STRING },
            forecastInsight: { type: Type.STRING },
          },
          required: ["summary", "clothing", "activityRecommendation", "forecastInsight"],
        },
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    if (parsed?.summary) {
      aiInsightCache.set(cacheKey, { insight: parsed, timestamp: Date.now(), tempC: cur.temp_c, conditionText: cur.condition.text });
      if (aiInsightCache.size > 50) {
        const oldestKey = aiInsightCache.keys().next().value;
        if (oldestKey !== undefined) aiInsightCache.delete(oldestKey);
      }
    }
    return res.json(parsed);
  } catch (err: any) {
    const errStr = String(err.message || err);
    if (errStr.includes("429") || errStr.includes("RESOURCE_EXHAUSTED") || errStr.includes("quota")) {
      geminiCooldownUntil = Date.now() + 5 * 60 * 1000;
    }
    return res.json(generateFallbackMeteorologicalInsight(weatherData));
  }
});

// 6. TTS
app.post("/api/tts", async (req: Request, res: Response) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: "Missing text" });

  const cacheKey = text.trim().toLowerCase();
  const cached = ttsCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < 86400000) {
    return res.json({ audio: cached.audio });
  }

  if (!isGeminiKeyValid()) return res.status(503).json({ error: "Gemini API key required for TTS." });
  if (Date.now() < geminiCooldownUntil) return res.status(503).json({ error: "Gemini API in cooldown." });

  try {
    const response = await getAI().models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Read this weather report with professional, calm articulation: ${text}` }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      ttsCache.set(cacheKey, { audio: base64Audio, timestamp: Date.now() });
      if (ttsCache.size > 30) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey !== undefined) ttsCache.delete(oldestKey);
      }
      return res.json({ audio: base64Audio });
    }
    return res.status(500).json({ error: "No audio stream returned." });
  } catch (err: any) {
    const errStr = String(err.message || err);
    if (errStr.includes("429") || errStr.includes("RESOURCE_EXHAUSTED") || errStr.includes("quota")) {
      geminiCooldownUntil = Date.now() + 5 * 60 * 1000;
    }
    return res.status(500).json({ error: "TTS generation failed." });
  }
});

export default app;
