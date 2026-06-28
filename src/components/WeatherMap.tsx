import { useEffect, useRef, useState, KeyboardEvent } from "react";
import {
  Thermometer,
  Wind,
  CloudRain,
  Cloud,
  Compass,
  Globe,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Search,
  Moon,
  Sun,
  MapPin,
  Droplets,
  Activity,
  ShieldAlert,
  Sparkles,
  Info,
  CheckCircle,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Layers,
  Snowflake
} from "lucide-react";

declare const Cesium: any;

interface WeatherMapProps {
  lat: number;
  lon: number;
  cityName: string;
  temp: number;
  conditionText: string;
  humidity?: number;
  windKph?: number;
  onMapClick?: (lat: number, lon: number) => void;
  onSearch?: (query: string) => void;
  theme?: "dark" | "light";
  isLoading?: boolean;
}

type MapLayerType = "temp" | "wind" | "rain" | "clouds" | "pressure" | "humidity" | "uv" | "aqi" | "snow";
type BaseLayerType = "satellite" | "terrain" | "hybrid" | "political" | "dark";

interface WindParticle {
  lon: number;
  lat: number;
  speed: number;
  life: number;
  maxLife: number;
  color: string;
}

interface SnowParticle {
  lon: number;
  lat: number;
  speedY: number;
  speedX: number;
  size: number;
}

export default function WeatherMap({
  lat,
  lon,
  cityName,
  temp,
  conditionText,
  humidity = 45,
  windKph = 12,
  onMapClick,
  onSearch,
  isLoading
}: WeatherMapProps) {
  const [activeLayer, setActiveLayer] = useState<MapLayerType>("temp");
  const [baseLayer, setBaseLayer] = useState<BaseLayerType>("satellite");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [searchVal, setSearchVal] = useState("");
  const [showPromptPanel, setShowPromptPanel] = useState(false);
  const [cesiumLoaded, setCesiumLoaded] = useState(false);
  const [floatingPopupPos, setFloatingPopupPos] = useState<{ x: number; y: number } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const cesiumContainerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<any>(null);
  const weatherCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const weatherEntityRef = useRef<any>(null);
  const markerEntityRef = useRef<any>(null);

  const simulationTime = useRef(0);
  const windParticles = useRef<WindParticle[]>([]);
  const snowParticles = useRef<SnowParticle[]>([]);

  // 1. Load Cesium from CDN and check window.Cesium availability
  useEffect(() => {
    let checkInterval = setInterval(() => {
      if (typeof Cesium !== "undefined") {
        clearInterval(checkInterval);
        setCesiumLoaded(true);
      }
    }, 100);

    return () => clearInterval(checkInterval);
  }, []);

  // 2. Initialize Cesium Viewer
  useEffect(() => {
    if (!cesiumLoaded || !cesiumContainerRef.current || viewerRef.current) return;

    try {
      // Set Ion access token provided by the user
      Cesium.Ion.defaultAccessToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJiMDFiOGYxNC0xYWY2LTQyMmEtOTBkYS1jYTY4ODNkOTAyNGYiLCJpZCI6NDQ5NTE4LCJpc3MiOiJodHRwczovL2FwaS5jZXNpdW0uY29tIiwiYXVkIjoidW5kZWZpbmVkX2RlZmF1bHQiLCJpYXQiOjE3ODI0OTkyMzh9.DOtzoXp8kycmQlt3ynUnWOiQPbVPANEZNbDNYd1L-Xw";

      const viewer = new Cesium.Viewer(cesiumContainerRef.current, {
        geocoder: false,
        homeButton: false,
        sceneModePicker: false,
        baseLayerPicker: false,
        navigationHelpButton: false,
        animation: false,
        timeline: false,
        fullscreenButton: false,
        infoBox: false,
        selectionIndicator: false,
        navigationInstructionsInitiallyVisible: false,
        requestRenderMode: false,
        scene3DOnly: true,
        skyAtmosphere: new Cesium.SkyAtmosphere(),
        creditContainer: document.createElement("div"), // Hide default footer credentials cleanly
      });

      // Enable atmospheric scattering, horizon glow, and dynamic sun lighting (Day/Night cycle)
      viewer.scene.globe.enableLighting = true;
      viewer.scene.globe.showWaterEffect = true;
      viewer.scene.globe.showAtmosphere = true;
      viewer.scene.skyAtmosphere.show = true;
      viewer.scene.fog.enabled = true;

      // Enable realistic lighting options
      viewer.scene.globe.dynamicAtmosphereLighting = true;
      viewer.scene.globe.dynamicAtmosphereLightingFromSun = true;

      // Enable stars, sun and moon in space background
      viewer.scene.sun = new Cesium.Sun();
      viewer.scene.sun.show = true;
      viewer.scene.moon = new Cesium.Moon();
      viewer.scene.moon.show = true;
      viewer.scene.backgroundColor = Cesium.Color.BLACK;

      // Enable premium screen space camera constraints and inertia parameters
      viewer.scene.screenSpaceCameraController.minimumZoomDistance = 50; // Allow zooming down to 50 meters for close-up manual detail
      viewer.scene.screenSpaceCameraController.maximumZoomDistance = 50000000; // 50,000km altitude to zoom out beautifully and show full sphere in space
      viewer.scene.screenSpaceCameraController.inertiaSpin = 0.88;
      viewer.scene.screenSpaceCameraController.inertiaTranslate = 0.88;
      viewer.scene.screenSpaceCameraController.inertiaZoom = 0.88;

      viewerRef.current = viewer;

      // Initialize wind and snow particles
      const winds: WindParticle[] = [];
      for (let i = 0; i < 250; i++) {
        winds.push({
          lon: -180 + Math.random() * 360,
          lat: -75 + Math.random() * 150,
          speed: 1.2 + Math.random() * 2.0,
          life: 0,
          maxLife: 40 + Math.floor(Math.random() * 60),
          color: "rgba(56, 189, 248, 0.75)"
        });
      }
      windParticles.current = winds;

      const snows: SnowParticle[] = [];
      for (let i = 0; i < 150; i++) {
        snows.push({
          lon: -180 + Math.random() * 360,
          lat: Math.random() > 0.5 ? 55 + Math.random() * 30 : -85 + Math.random() * 25, // Poles
          speedY: 0.4 + Math.random() * 0.8,
          speedX: -0.2 + Math.random() * 0.4,
          size: 1 + Math.random() * 2
        });
      }
      snowParticles.current = snows;

      // Build weather canvas layer
      const weatherCanvas = document.createElement("canvas");
      weatherCanvas.width = 1024;
      weatherCanvas.height = 512;
      weatherCanvasRef.current = weatherCanvas;

      // Mount weather canvas as an interactive ellipsoid-wrapped Entity Rectangle
      const weatherEntity = viewer.entities.add({
        rectangle: {
          coordinates: Cesium.Rectangle.fromDegrees(-180, -90, 180, 90),
          material: new Cesium.ImageMaterialProperty({
            image: weatherCanvas,
            transparent: true,
          }),
        },
      });
      weatherEntityRef.current = weatherEntity;

      // Handle left click mapping
      const clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      clickHandler.setInputAction((clickEvent: any) => {
        const cartesian = viewer.scene.camera.pickEllipsoid(clickEvent.position, viewer.scene.globe.ellipsoid);
        if (cartesian) {
          const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
          const clickedLat = Cesium.Math.toDegrees(cartographic.latitude);
          const clickedLon = Cesium.Math.toDegrees(cartographic.longitude);
          if (onMapClick) {
            onMapClick(clickedLat, clickedLon);
          }
        }
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

      // Trigger base layer update
      updateBaseLayer("satellite");

    } catch (e) {
      console.error("Cesium initialization error:", e);
    }

    return () => {
      if (viewerRef.current) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
    };
  }, [cesiumLoaded]);

  // 3. Handle base map switching instantly without reloading the globe
  const updateBaseLayer = (mode: BaseLayerType) => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    const layers = viewer.imageryLayers;
    layers.removeAll();

    let provider;
    if (mode === "satellite" || mode === "hybrid") {
      provider = new Cesium.UrlTemplateImageryProvider({
        url: "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        maximumLevel: 19,
      });
    } else if (mode === "dark") {
      provider = new Cesium.UrlTemplateImageryProvider({
        url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
        subdomains: ["a", "b", "c", "d"],
        maximumLevel: 19,
      });
    } else if (mode === "political") {
      provider = new Cesium.UrlTemplateImageryProvider({
        url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
        subdomains: ["a", "b", "c", "d"],
        maximumLevel: 19,
      });
    } else {
      // Terrain mode uses CartoDB Voyager English base too
      provider = new Cesium.UrlTemplateImageryProvider({
        url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
        subdomains: ["a", "b", "c", "d"],
        maximumLevel: 19,
      });
    }

    layers.addImageryProvider(provider);

    // Hybrid overlays town and city labels over satellite view
    if (mode === "hybrid") {
      const labelProvider = new Cesium.UrlTemplateImageryProvider({
        url: "https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png",
        subdomains: ["a", "b", "c", "d"],
        maximumLevel: 19,
      });
      layers.addImageryProvider(labelProvider);
    }

    // Toggle real terrain heights
    if (mode === "terrain") {
      try {
        if (typeof Cesium.createWorldTerrainAsync === "function") {
          Cesium.createWorldTerrainAsync().then((terrainProvider: any) => {
            viewer.terrainProvider = terrainProvider;
          }).catch(() => {
            viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
          });
        } else if (typeof Cesium.createWorldTerrain === "function") {
          viewer.terrainProvider = Cesium.createWorldTerrain();
        }
      } catch (e) {
        viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
      }
    } else {
      viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
    }
  };

  useEffect(() => {
    updateBaseLayer(baseLayer);
  }, [baseLayer, cesiumLoaded]);

  // Resize observer to ensure Cesium canvas matches container size precisely and stays centered
  useEffect(() => {
    if (!cesiumLoaded || !cesiumContainerRef.current) return;

    const resizeObserver = new ResizeObserver(() => {
      if (viewerRef.current) {
        viewerRef.current.resize();
      }
    });

    resizeObserver.observe(cesiumContainerRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [cesiumLoaded]);

  // 4. Handle flyTo and drop 3D Marker when incoming lat/lon changes
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    // Stop auto rotating when pinned at a location
    setAutoRotate(false);

    // Smooth flyTo transition with cinematic ease-in/ease-out to zoom into the pinned region
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(lon, lat, 150000), // Height of 150 km to zoom into the pinned location perfectly and fully
      orientation: {
        heading: Cesium.Math.toRadians(0.0),
        pitch: Cesium.Math.toRadians(-90.0), // Pitch angled straight down to center the target perfectly in the viewport
        roll: 0.0
      },
      duration: 2.5,
      easingFunction: Cesium.EasingFunction.QUADRATIC_IN_OUT,
    });

    // Remove existing marker entity
    if (markerEntityRef.current) {
      viewer.entities.remove(markerEntityRef.current);
    }

    // Add high-fidelity 3D pulse pin marker
    markerEntityRef.current = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(lon, lat, 100),
      point: {
        pixelSize: 12,
        color: Cesium.Color.fromCssColorString("#ef4444"),
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2.5,
        disableDepthTestDistance: Number.POSITIVE_INFINITY, // keep visible over hills
      },
    });

  }, [lat, lon, cesiumLoaded]);

  // 5. Dynamic 60 FPS Weather layer canvas update loop and UI Popup Tracker
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    let animFrame: number;

    const renderLoop = () => {
      simulationTime.current += 1;

      // Update Auto Rotate camera
      if (autoRotate) {
        viewer.camera.rotate(Cesium.Cartesian3.UNIT_Z, 0.0008);
      }

      // Track 3D city pin to position floating HTML popup dynamically on screen
      if (lat !== undefined && lon !== undefined) {
        const cartesianPos = Cesium.Cartesian3.fromDegrees(lon, lat, 100);
        const screenPos = viewer.scene.cartesianToCanvasCoordinates(cartesianPos);
        if (screenPos) {
          setFloatingPopupPos({ x: screenPos.x, y: screenPos.y });
        } else {
          setFloatingPopupPos(null);
        }
      }

      // Draw the dynamic weather systems on the 1024x512 canvas
      const canvas = weatherCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          // Projected coordinates helper
          const getXY = (pLon: number, pLat: number) => {
            const x = ((pLon + 180) * canvas.width) / 360;
            const y = ((90 - pLat) * canvas.height) / 180;
            return { x, y };
          };

          if (activeLayer === "temp") {
            // Hot tropical belt gradient & cool polar limits
            const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
            grad.addColorStop(0, "rgba(224, 242, 254, 0.45)"); // North pole
            grad.addColorStop(0.3, "rgba(56, 189, 248, 0.25)");
            grad.addColorStop(0.5, "rgba(239, 68, 68, 0.4)"); // Equator
            grad.addColorStop(0.7, "rgba(56, 189, 248, 0.25)");
            grad.addColorStop(1, "rgba(224, 242, 254, 0.45)"); // South pole
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Shifting thermal jet stream waves
            ctx.fillStyle = "rgba(239, 68, 68, 0.05)";
            for (let i = 0; i < 3; i++) {
              ctx.beginPath();
              ctx.moveTo(0, canvas.height / 2);
              for (let x = 0; x <= canvas.width; x += 20) {
                const yOffset = Math.sin(x * 0.015 + simulationTime.current * 0.01 + i) * 35;
                ctx.lineTo(x, canvas.height / 2 + yOffset + (i - 1) * 30);
              }
              ctx.lineTo(canvas.width, canvas.height);
              ctx.lineTo(0, canvas.height);
              ctx.closePath();
              ctx.fill();
            }
          }

          else if (activeLayer === "wind") {
            // Animate 250 flowing wind vector streams
            ctx.lineWidth = 1.5;
            windParticles.current.forEach((p) => {
              const oldPos = getXY(p.lon, p.lat);

              // Update coordinates based on planetary circulation currents
              p.lon += p.speed * 0.35;
              const jetStream = Math.sin(p.lon * 0.08 + simulationTime.current * 0.02) * 0.4;
              p.lat += jetStream;

              p.life += 1;
              if (p.lon > 180) p.lon = -180;
              if (p.lat > 85 || p.lat < -85 || p.life > p.maxLife) {
                p.lon = -180 + Math.random() * 360;
                p.lat = -75 + Math.random() * 150;
                p.life = 0;
              }

              const newPos = getXY(p.lon, p.lat);

              // Draw neon flow vectors
              ctx.beginPath();
              ctx.moveTo(oldPos.x, oldPos.y);
              ctx.lineTo(newPos.x, newPos.y);
              ctx.strokeStyle = `rgba(45, 212, 191, ${Math.min(1, (p.maxLife - p.life) / 15) * 0.65})`;
              ctx.stroke();
            });
          }

          else if (activeLayer === "rain") {
            // Concentric storm scan sweeps in humid belts
            ctx.fillStyle = "rgba(74, 222, 128, 0.15)";
            for (let i = 0; i < 4; i++) {
              const pulseRadius = (simulationTime.current * 0.8 + i * 45) % 120;
              ctx.beginPath();
              ctx.arc(canvas.width * 0.25 + i * 150, canvas.height * 0.4, pulseRadius, 0, Math.PI * 2);
              ctx.strokeStyle = `rgba(239, 68, 68, ${Math.max(0, 1 - pulseRadius / 120) * 0.4})`;
              ctx.lineWidth = 3;
              ctx.stroke();
            }
            // Add a major tropical storm scan block
            const stormCenter = getXY(85, 20); // Indian subcontinent area
            const rPulse = (simulationTime.current * 0.6) % 80;
            ctx.strokeStyle = "rgba(59, 130, 246, 0.5)";
            ctx.beginPath();
            ctx.arc(stormCenter.x, stormCenter.y, rPulse, 0, Math.PI * 2);
            ctx.stroke();
          }

          else if (activeLayer === "clouds") {
            // Organic fractal cloud plumes drifting from West to East
            for (let i = 0; i < 6; i++) {
              ctx.fillStyle = `rgba(255, 255, 255, ${0.12 - i * 0.015})`;
              const driftX = (simulationTime.current * (0.2 + i * 0.08)) % canvas.width;
              ctx.beginPath();
              ctx.arc(driftX, canvas.height * 0.35, 110 + i * 25, 0, Math.PI * 2);
              ctx.arc((driftX + 500) % canvas.width, canvas.height * 0.6, 90 + i * 20, 0, Math.PI * 2);
              ctx.arc((driftX + 200) % canvas.width, canvas.height * 0.2, 130 + i * 30, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          else if (activeLayer === "pressure") {
            // Dynamic Concentric Isobars & isobaric fronts
            ctx.strokeStyle = "rgba(16, 185, 129, 0.3)";
            ctx.lineWidth = 1;
            for (let y = 60; y < canvas.height; y += 70) {
              ctx.beginPath();
              ctx.moveTo(0, y + Math.sin(simulationTime.current * 0.02 + y) * 15);
              ctx.lineTo(canvas.width, y + Math.sin(simulationTime.current * 0.02 + y) * 15);
              ctx.stroke();
            }

            // High & Low Pressure hubs text
            ctx.fillStyle = "#f87171";
            ctx.font = "bold 13px 'JetBrains Mono', monospace";
            ctx.fillText("L", canvas.width * 0.3, canvas.height * 0.4);
            ctx.fillText("L", canvas.width * 0.8, canvas.height * 0.7);

            ctx.fillStyle = "#60a5fa";
            ctx.fillText("H", canvas.width * 0.55, canvas.height * 0.3);
            ctx.fillText("H", canvas.width * 0.15, canvas.height * 0.65);
          }

          else if (activeLayer === "humidity") {
            // Deep emerald/teal swirling moisture currents
            const swirlGrad = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 20, canvas.width / 2, canvas.height / 2, canvas.height * 0.6);
            swirlGrad.addColorStop(0, "rgba(20, 184, 166, 0.35)");
            swirlGrad.addColorStop(0.5, "rgba(14, 165, 233, 0.15)");
            swirlGrad.addColorStop(1, "rgba(14, 165, 233, 0)");
            ctx.fillStyle = swirlGrad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }

          else if (activeLayer === "uv") {
            // Equator high-intensity UV exposure bands
            const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
            grad.addColorStop(0, "rgba(168, 85, 247, 0)");
            grad.addColorStop(0.45, "rgba(249, 115, 22, 0.15)");
            grad.addColorStop(0.5, "rgba(168, 85, 247, 0.5)"); // Extreme equator UV index
            grad.addColorStop(0.55, "rgba(249, 115, 22, 0.15)");
            grad.addColorStop(1, "rgba(168, 85, 247, 0)");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }

          else if (activeLayer === "aqi") {
            // Urban regional localized smog plumes
            ctx.fillStyle = "rgba(168, 85, 247, 0.12)";
            const hubs = [
              { x: 0.3, y: 0.4 }, // NA East Coast
              { x: 0.5, y: 0.35 }, // Europe
              { x: 0.75, y: 0.45 } // East Asia
            ];
            hubs.forEach((hub) => {
              const hx = hub.x * canvas.width;
              const hy = hub.y * canvas.height;
              const aPulse = 50 + Math.sin(simulationTime.current * 0.04) * 20;
              ctx.beginPath();
              ctx.arc(hx, hy, aPulse, 0, Math.PI * 2);
              ctx.fill();
            });
          }

          else if (activeLayer === "snow") {
            // Snow flake particle drifts for cold zones
            snowParticles.current.forEach((sp) => {
              const oldPos = getXY(sp.lon, sp.lat);
              sp.lat -= sp.speedY * 0.1;
              sp.lon += sp.speedX * 0.1;

              if (sp.lat < -90) sp.lat = 90;
              if (sp.lat > 90) sp.lat = -90;
              if (sp.lon > 180) sp.lon = -180;
              if (sp.lon < -180) sp.lon = 180;

              const newPos = getXY(sp.lon, sp.lat);
              ctx.beginPath();
              ctx.arc(newPos.x, newPos.y, sp.size, 0, Math.PI * 2);
              ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
              ctx.fill();
            });
          }

          // Redraw the imagery layer texture on Cesium
          if (weatherEntityRef.current) {
            weatherEntityRef.current.rectangle.material.image = canvas;
          }
        }
      }

      animFrame = requestAnimationFrame(renderLoop);
    };

    renderLoop();

    return () => {
      cancelAnimationFrame(animFrame);
    };
  }, [cesiumLoaded, activeLayer, autoRotate, lat, lon]);

  const handleZoomIn = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const height = viewer.camera.positionCartographic.height;
    const amount = Math.max(50, height * 0.3);
    viewer.camera.zoomIn(amount);
  };

  const handleZoomOut = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const height = viewer.camera.positionCartographic.height;
    const amount = Math.max(50, height * 0.35);
    viewer.camera.zoomOut(amount);
  };

  const handleReset = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(lon, lat, 18000000), // Fit entire Earth sphere nicely
      orientation: {
        heading: Cesium.Math.toRadians(0.0),
        pitch: Cesium.Math.toRadians(-90.0), // Center looking straight down at Earth
        roll: 0.0
      },
      duration: 1.8,
    });
    setAutoRotate(true);
  };

  const handleSearchSubmit = (e?: any) => {
    if (e) e.preventDefault();
    if (searchVal.trim() && onSearch) {
      onSearch(searchVal.trim());
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearchSubmit();
    }
  };

  const getLayerTelemetryValue = () => {
    switch (activeLayer) {
      case "temp": return `${temp.toFixed(1)}°C`;
      case "wind": return `${windKph} km/h`;
      case "rain": return temp > 0 ? "0.0 mm/h" : "0.5 mm/h";
      case "clouds": return conditionText.toLowerCase().includes("cloud") ? "84%" : "12%";
      case "pressure": return "1013 hPa";
      case "humidity": return `${humidity}%`;
      case "uv": return temp > 28 ? "8.5 UVI" : "3.0 UVI";
      case "aqi": return "45 Good";
      case "snow": return temp <= 1 ? "1.2 cm/h" : "0.0 cm/h";
      default: return "";
    }
  };

  // Weather overlay types
  const layers: { type: MapLayerType; label: string; icon: any; color: string }[] = [
    { type: "temp", label: "Thermal Range", icon: Thermometer, color: "text-red-400" },
    { type: "wind", label: "Wind Particles", icon: Wind, color: "text-teal-400" },
    { type: "rain", label: "Rain Radar", icon: CloudRain, color: "text-indigo-400" },
    { type: "clouds", label: "Clouds Cover", icon: Cloud, color: "text-slate-300" },
    { type: "pressure", label: "Isobar Pressure", icon: Compass, color: "text-emerald-400" },
    { type: "humidity", label: "Humidity", icon: Droplets, color: "text-blue-400" },
    { type: "uv", label: "UV Index", icon: Sun, color: "text-amber-400" },
    { type: "aqi", label: "Air Quality", icon: ShieldAlert, color: "text-purple-400" },
    { type: "snow", label: "Snow Depth", icon: Snowflake, color: "text-sky-300" },
  ];

  return (
    <div
      id="weather-intelligence-map"
      className={`relative w-full overflow-hidden transition-all duration-300 rounded-3xl ${
        isFullscreen ? "fixed inset-0 z-[9999] h-screen w-screen" : "h-[380px] sm:h-[480px] md:h-[620px] lg:h-[720px]"
      } bg-[#010206] border border-slate-900 shadow-2xl flex flex-col`}
    >
      {/* 3D Space & Cesium Viewport */}
      <div ref={containerRef} className="relative flex-1 w-full h-full overflow-hidden">

        {/* Loader Screen */}
        {!cesiumLoaded && (
          <div className="absolute inset-0 bg-[#010206] z-[10005] flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center">
              <div className="absolute w-24 h-24 border border-blue-500/30 rounded-full animate-ping" />
              <div className="w-14 h-14 bg-slate-900 border border-slate-800 rounded-full flex items-center justify-center text-blue-400 shadow-xl">
                <Globe className="w-6.5 h-6.5 animate-spin" style={{ animationDuration: "3s" }} />
              </div>
            </div>
            <p className="text-[11px] font-mono font-bold text-slate-300 mt-6 tracking-widest uppercase">
              Connecting Cesium 3D Satellite Core...
            </p>
          </div>
        )}

        {/* Real 3D Globe Container */}
        <div ref={cesiumContainerRef} className="w-full h-full" style={{ minHeight: "100%" }} />

        {/* ----------------- SPECS/CHECKLIST TOGGLE ----------------- */}
        <div className={`absolute top-20 left-4 z-[1000] hidden lg:block transition-all duration-300 ${showPromptPanel ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-[250px] pointer-events-none"}`}>
          <div className="w-[280px] max-h-[380px] overflow-y-auto bg-black/70 border border-slate-800/80 rounded-2xl p-4 backdrop-blur-md text-white font-sans text-xs scrollbar-thin scrollbar-thumb-slate-800">
            <div className="flex items-center justify-between border-b border-slate-800/60 pb-2 mb-3">
              <span className="text-emerald-400 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                Cesium 3D Sphere Specs
              </span>
              <button onClick={() => setShowPromptPanel(false)} className="text-[10px] text-slate-500 hover:text-white uppercase tracking-wider">
                Hide
              </button>
            </div>

            <p className="text-[10px] text-slate-400 mb-2 italic">
              "Atmosphere AI is integrated with premium high-fidelity CesiumJS 3D Earth terrain imagery."
            </p>

            <div className="space-y-2">
              <div>
                <b className="text-emerald-500 font-mono text-[9px] uppercase tracking-wider block mb-1">Interactive Features</b>
                <ul className="space-y-1 text-slate-300 pl-2 border-l border-emerald-500/20">
                  <li className="flex items-start gap-1">
                    <CheckCircle className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Real-world Satellite Terrain</span>
                  </li>
                  <li className="flex items-start gap-1">
                    <CheckCircle className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Inertial Orbit & Pitch camera</span>
                  </li>
                  <li className="flex items-start gap-1">
                    <CheckCircle className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Day/Night Solar terminator cycles</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Restore Specs panel button */}
        {!showPromptPanel && cesiumLoaded && (
          <button
            onClick={() => setShowPromptPanel(true)}
            className="absolute top-20 left-4 z-[1000] hidden lg:flex items-center gap-1.5 py-1.5 px-3 bg-black/60 border border-slate-800/80 rounded-full text-[9px] font-mono uppercase tracking-wider text-slate-300 backdrop-blur-md"
          >
            <Info className="w-3.5 h-3.5 text-emerald-400" />
            Show Earth Specs
          </button>
        )}

        {/* ----------------- TOP WEATHER OVERLAY CONTROLS ----------------- */}
        <div className="absolute top-4 left-4 z-[1000] flex flex-wrap gap-1.5 max-w-[calc(100%-8rem)]">
          {layers.map((l) => {
            const Icon = l.icon;
            const isActive = activeLayer === l.type;
            return (
              <button
                key={l.type}
                onClick={() => setActiveLayer(l.type)}
                className={`flex items-center space-x-1.5 py-1.5 px-3 rounded-full text-[10px] font-bold tracking-tight backdrop-blur-md transition-all duration-150 shadow-md border ${isActive
                    ? "bg-[#0066ff] text-white border-[#0066ff] shadow-[#0066ff]/20"
                    : "bg-black/40 text-slate-300 border-slate-800/80 hover:bg-black/60 hover:text-white"
                  }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-white animate-pulse" : l.color}`} />
                <span>{l.label}</span>
              </button>
            );
          })}
        </div>

        {/* ----------------- RIGHT VERTICAL HUD TOOLBAR ----------------- */}
        <div className="absolute top-4 right-4 z-[1000] flex flex-col items-center gap-4 bg-black/40 border border-slate-800/60 p-2.5 rounded-3xl backdrop-blur-md">
          {/* Spin Auto Rotate button */}
          <div className="flex flex-col items-center">
            <button
              onClick={() => setAutoRotate(!autoRotate)}
              className={`w-9 h-9 flex items-center justify-center rounded-full transition-all duration-200 border ${autoRotate
                  ? "bg-[#0066ff]/20 text-[#0066ff] border-[#0066ff]"
                  : "bg-slate-900/60 text-slate-300 border-slate-800 hover:bg-slate-800"
                }`}
            >
              <RefreshCw className={`w-4 h-4 ${autoRotate ? "animate-spin" : ""}`} style={{ animationDuration: "14s" }} />
            </button>
            <span className="text-[7px] font-bold text-slate-400 mt-1 tracking-tighter uppercase text-center block w-10">
              Auto Spin
            </span>
          </div>

          {/* Zoom In button */}
          <div className="flex flex-col items-center">
            <button
              onClick={handleZoomIn}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-900/60 text-slate-300 border border-slate-800 hover:bg-slate-800 transition-all duration-200"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <span className="text-[7px] font-bold text-slate-400 mt-1 tracking-tighter uppercase text-center block w-10">
              Zoom In
            </span>
          </div>

          {/* Zoom Out button */}
          <div className="flex flex-col items-center">
            <button
              onClick={handleZoomOut}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-900/60 text-slate-300 border border-slate-800 hover:bg-slate-800 transition-all duration-200"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-[7px] font-bold text-slate-400 mt-1 tracking-tighter uppercase text-center block w-10">
              Zoom Out
            </span>
          </div>

          {/* Reset View button */}
          <div className="flex flex-col items-center">
            <button
              onClick={handleReset}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-900/60 text-slate-300 border border-slate-800 hover:bg-slate-800 transition-all duration-200"
            >
              <Compass className="w-4 h-4 text-rose-500" />
            </button>
            <span className="text-[7px] font-bold text-slate-400 mt-1 tracking-tighter uppercase text-center block w-10">
              Reset View
            </span>
          </div>

          {/* Fullscreen toggle button */}
          <div className="flex flex-col items-center">
            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-900/60 text-slate-300 border border-slate-800 hover:bg-slate-800 transition-all duration-200"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <span className="text-[7px] font-bold text-slate-400 mt-1 tracking-tighter uppercase text-center block w-10">
              Fullscreen
            </span>
          </div>
        </div>

        {/* ----------------- FLOATING POPUP FLOATS ABOVE GLOBE ----------------- */}
        {floatingPopupPos && (
          <div
            className="absolute z-[10004] -translate-x-1/2 -translate-y-[calc(100%+14px)] transition-all pointer-events-none duration-75"
            style={{
              left: `${floatingPopupPos.x}px`,
              top: `${floatingPopupPos.y}px`,
            }}
          >
            <div className="bg-black/85 border border-sky-400/40 rounded-xl px-3 py-2 text-white font-sans text-[10px] w-48 shadow-2xl backdrop-blur-md">
              <b className="text-[#0066ff] font-bold uppercase tracking-widest text-[8px] block">{cityName}</b>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-white font-mono font-bold text-sm">{temp.toFixed(1)}°C</span>
                <span className="text-slate-300 font-mono text-[9px] truncate">{conditionText}</span>
              </div>
              <div className="grid grid-cols-2 gap-x-2 mt-1.5 pt-1.5 border-t border-slate-800/80 text-[8px] text-slate-400">
                <div>Hum: {humidity}%</div>
                <div>Wind: {windKph}km/h</div>
              </div>
            </div>
            {/* Elegant pointer arrow */}
            <div className="w-3 h-3 bg-black/85 border-r border-b border-sky-400/40 transform rotate-45 mx-auto -translate-y-1.5" />
          </div>
        )}

        {/* ----------------- BOTTOM LEFT COLOR SCALE LEGEND ----------------- */}
        <div className="absolute bottom-6 left-6 z-[1000] hidden md:block bg-black/50 border border-slate-800/60 p-3.5 rounded-2xl backdrop-blur-md w-56 text-white font-sans text-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-bold text-[9px] uppercase tracking-wider text-slate-300">
              {activeLayer.toUpperCase()} SCALE
            </span>
            <span className="text-[8px] font-mono text-[#38bdf8]">Live</span>
          </div>

          {/* Continuous premium visual scale */}
          <div className={`h-2.5 w-full rounded-full mb-1 ${activeLayer === "temp" ? "bg-gradient-to-r from-sky-400 via-emerald-400 via-orange-400 to-red-500" :
              activeLayer === "wind" ? "bg-gradient-to-r from-teal-900 via-teal-500 to-teal-200" :
                activeLayer === "rain" ? "bg-gradient-to-r from-blue-900 via-amber-500 to-red-500" :
                  activeLayer === "clouds" ? "bg-gradient-to-r from-slate-900 via-slate-500 to-slate-100" :
                    activeLayer === "pressure" ? "bg-gradient-to-r from-emerald-900 via-emerald-500 to-emerald-200" :
                      activeLayer === "humidity" ? "bg-gradient-to-r from-sky-900 via-sky-500 to-sky-200" :
                        activeLayer === "uv" ? "bg-gradient-to-r from-yellow-300 via-orange-500 to-purple-500" :
                          activeLayer === "snow" ? "bg-gradient-to-r from-slate-800 via-sky-200 to-white" :
                            "bg-gradient-to-r from-green-500 via-amber-500 to-purple-500" // AQI
            }`} />

          {/* Scale label markers */}
          <div className="flex justify-between text-[8px] font-mono text-slate-400">
            {activeLayer === "temp" && (
              <>
                <span>-40</span>
                <span>-20</span>
                <span>0</span>
                <span>20</span>
                <span>40</span>
              </>
            )}
            {activeLayer === "wind" && (
              <>
                <span>0</span>
                <span>10</span>
                <span>20</span>
                <span>30</span>
                <span>40+</span>
              </>
            )}
            {activeLayer === "rain" && (
              <>
                <span>0</span>
                <span>15</span>
                <span>30</span>
                <span>45</span>
                <span>60+</span>
              </>
            )}
            {activeLayer === "clouds" && (
              <>
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </>
            )}
            {activeLayer === "pressure" && (
              <>
                <span>980</span>
                <span>995</span>
                <span>1010</span>
                <span>1025</span>
                <span>1040</span>
              </>
            )}
            {activeLayer === "humidity" && (
              <>
                <span>0%</span>
                <span>30%</span>
                <span>60%</span>
                <span>90%</span>
                <span>100%</span>
              </>
            )}
            {activeLayer === "uv" && (
              <>
                <span>0-2 Low</span>
                <span>5 Mod</span>
                <span>7 High</span>
                <span>11+ Ext</span>
              </>
            )}
            {activeLayer === "aqi" && (
              <>
                <span>0 Good</span>
                <span>50 Mod</span>
                <span>100 Unh</span>
                <span>150+ Haz</span>
              </>
            )}
            {activeLayer === "snow" && (
              <>
                <span>0 cm</span>
                <span>1 cm</span>
                <span>2 cm</span>
                <span>3 cm</span>
                <span>4+ cm</span>
              </>
            )}
          </div>
        </div>

        {/* ----------------- TOP CENTER METEOROLOGICAL SEARCH BAR ----------------- */}
        <div className="absolute top-16 left-1/2 transform -translate-x-1/2 z-[1001] w-[320px] max-w-[calc(100%-4rem)] hidden md:block">
          <form onSubmit={handleSearchSubmit} className="relative w-full">
            <input
              type="text"
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search city, country or coordinates..."
              className="w-full bg-black/60 border border-slate-800/80 hover:bg-black/70 focus:bg-black/85 text-white placeholder-slate-400 font-sans text-xs py-2 pl-9 pr-4 rounded-full outline-none backdrop-blur-md shadow-2xl transition-all duration-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50"
            />
            <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
          </form>
        </div>

        {/* ----------------- BOTTOM RIGHT METRICS TELEMETRY CARD ----------------- */}
        <div className="absolute bottom-6 right-6 z-[1000] hidden lg:block bg-black/55 border border-slate-800/60 p-4 rounded-2xl backdrop-blur-md w-72 text-white font-sans text-xs">
          <div className="flex items-center justify-between border-b border-slate-800/40 pb-2 mb-3">
            <span className="text-[10px] tracking-widest font-bold uppercase text-slate-400 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#0066ff]" />
              LOCATION
            </span>
            {temp > 18 ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-400" />}
          </div>

          <div className="text-sm font-bold truncate tracking-tight text-white mb-2">{cityName}</div>

          <div className="grid grid-cols-2 gap-y-1.5 text-[10px] font-mono text-slate-300">
            <div className="flex flex-col">
              <span className="text-slate-500 text-[8px] uppercase tracking-wider block">Latitude:</span>
              <span className="font-semibold text-slate-200">{lat >= 0 ? `${lat.toFixed(4)}° N` : `${Math.abs(lat).toFixed(4)}° S`}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-500 text-[8px] uppercase tracking-wider block">Longitude:</span>
              <span className="font-semibold text-slate-200">{lon >= 0 ? `${lon.toFixed(4)}° E` : `${Math.abs(lon).toFixed(4)}° W`}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-500 text-[8px] uppercase tracking-wider block">Temperature:</span>
              <span className="font-semibold text-sky-400">{temp.toFixed(1)}°C</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-500 text-[8px] uppercase tracking-wider block">Condition:</span>
              <span className="font-semibold text-slate-200 truncate">{conditionText}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-500 text-[8px] uppercase tracking-wider block">Humidity:</span>
              <span className="font-semibold text-teal-400">{humidity}%</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-500 text-[8px] uppercase tracking-wider block">Wind speed:</span>
              <span className="font-semibold text-emerald-400">{windKph} km/h</span>
            </div>
            <div className="flex flex-col col-span-2 pt-1 border-t border-slate-800/30">
              <span className="text-slate-500 text-[8px] uppercase tracking-wider block">Weather overlay:</span>
              <span className="font-bold text-[#38bdf8] flex items-center gap-1 text-[9px]">
                <Activity className="w-3 h-3 text-[#38bdf8]" />
                {activeLayer.toUpperCase()}: {getLayerTelemetryValue()}
              </span>
            </div>
          </div>
        </div>

        {/* ----------------- BOTTOM SATELLITE BASE LAYERS SWITCHER ----------------- */}
        <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 z-[1000] scale-90 md:scale-100 bg-black/50 border border-slate-800/80 p-1.5 rounded-full backdrop-blur-md flex items-center gap-1">
          {(["satellite", "terrain", "hybrid", "political", "dark"] as BaseLayerType[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setBaseLayer(mode)}
              className={`px-3 py-1.5 rounded-full text-[9px] font-bold uppercase tracking-wider transition-all duration-150 ${baseLayer === mode
                  ? "bg-[#0066ff] text-white shadow-md shadow-[#0066ff]/20"
                  : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* Live Loading state inside map - GREEN RADAR LOADING SIGN */}
        {isLoading && cesiumLoaded && (
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px] z-[10002] flex flex-col items-center justify-center transition-all duration-300 animate-[fadeIn_0.3s_ease-out] pointer-events-none">
            {/* Concentric Green Radar Grid Scanner */}
            <div className="relative w-80 h-80 md:w-96 md:h-96 rounded-full border border-emerald-500/30 flex items-center justify-center backdrop-blur-[1px] shadow-[0_0_50px_rgba(16,185,129,0.1)]">

              {/* Concentric grid rings */}
              <div className="absolute w-5/6 h-5/6 rounded-full border border-emerald-500/20 border-dashed" />
              <div className="absolute w-2/3 h-2/3 rounded-full border border-emerald-500/15" />
              <div className="absolute w-1/2 h-1/2 rounded-full border border-emerald-500/10 border-dashed" />
              <div className="absolute w-1/3 h-1/3 rounded-full border border-emerald-500/25" />
              <div className="absolute w-1/6 h-1/6 rounded-full border border-emerald-500/35" />

              {/* Radar Crosshairs */}
              <div className="absolute w-full h-[1px] bg-emerald-500/20" />
              <div className="absolute h-full w-[1px] bg-emerald-500/20" />

              {/* Crosshair Latitude / Longitude tick marks */}
              <div className="absolute top-0 bottom-0 left-1/2 w-4 -ml-2 flex flex-col justify-between py-4 text-[8px] font-mono font-bold text-emerald-500/50 select-none">
                <span>90°N</span>
                <span>45°N</span>
                <span>EQ</span>
                <span>45°S</span>
                <span>90°S</span>
              </div>
              <div className="absolute left-0 right-0 top-1/2 h-4 -mt-2 flex justify-between px-4 text-[8px] font-mono font-bold text-emerald-500/50 select-none">
                <span>180°W</span>
                <span>90°W</span>
                <span className="opacity-0">PM</span>
                <span>90°E</span>
                <span>180°E</span>
              </div>

              {/* Angle scale rotation ticks */}
              <div className="absolute inset-0 rounded-full border border-emerald-500/5 rotate-45" />
              <div className="absolute inset-0 rounded-full border border-emerald-500/5 -rotate-45" />

              {/* The Rotating Green Radar Sweep Line with fade trail */}
              <div className="absolute inset-0 rounded-full animate-[spin_3.5s_linear_infinite] overflow-hidden">
                <div
                  className="w-full h-full rounded-full"
                  style={{
                    background: "conic-gradient(from 0deg, rgba(16, 185, 129, 0.45) 0deg, rgba(16, 185, 129, 0.15) 30deg, rgba(16, 185, 129, 0.05) 90deg, rgba(16, 185, 129, 0) 180deg)"
                  }}
                />
                {/* Crisp neon green sweeping leading line */}
                <div className="absolute top-1/2 left-1/2 w-1/2 h-[2px] bg-gradient-to-r from-emerald-400 to-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.8)] origin-left -translate-y-1/2" />
              </div>

              {/* Scanning Target Blip */}
              <div className="absolute w-3.5 h-3.5 bg-emerald-400 rounded-full border border-white animate-ping" />
              <div className="absolute w-2 h-2 bg-emerald-500 rounded-full shadow-[0_0_10px_#10b981]" />

              {/* Satellite Scan Indicator Label */}
              <div className="absolute -bottom-10 left-1/2 transform -translate-x-1/2 bg-black/85 border border-emerald-500/40 px-4 py-1.5 rounded-full flex items-center gap-2 shadow-2xl">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-[9px] font-mono font-bold text-emerald-400 tracking-widest uppercase whitespace-nowrap">
                  Planetary Radar Lock: Scanning Coordinates...
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
