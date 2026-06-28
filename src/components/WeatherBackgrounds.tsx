import { useEffect, useRef } from "react";

interface WeatherBackgroundProps {
  conditionCode: number;
  conditionText: string;
  isDay: boolean;
  theme?: "dark" | "light";
}

export default function WeatherBackgrounds({
  conditionCode,
  conditionText,
  isDay,
  theme = "dark",
}: WeatherBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isVisualDay = isDay;

  // Normalize condition code to animation type
  const getBackgroundType = (): "sunny" | "cloudy" | "rainy" | "stormy" | "snowy" | "foggy" | "clear" => {
    const text = conditionText.toLowerCase();
    const code = conditionCode;

    if (code === 1000) {
      return isVisualDay ? "sunny" : "clear";
    }
    // Cloudy
    if ([1003, 1006, 1009, 1030, 1135, 1147].includes(code) || text.includes("cloud") || text.includes("overcast")) {
      if (text.includes("fog") || text.includes("mist")) return "foggy";
      return "cloudy";
    }
    // Rainy
    if (
      [1063, 1150, 1153, 1180, 1183, 1186, 1189, 1192, 1195, 1240, 1243, 1246].some((c) => c === code) ||
      text.includes("rain") ||
      text.includes("drizzle") ||
      text.includes("shower")
    ) {
      return "rainy";
    }
    // Stormy
    if ([1087, 1273, 1276, 1279, 1282].includes(code) || text.includes("thunder") || text.includes("storm")) {
      return "stormy";
    }
    // Snowy / Ice
    if (
      [1066, 1069, 1072, 1114, 1117, 1201, 1204, 1207, 1210, 1213, 1216, 1219, 1222, 1225, 1237, 1249, 1252, 1255, 1258, 1261, 1264].includes(code) ||
      text.includes("snow") ||
      text.includes("sleet") ||
      text.includes("hail") ||
      text.includes("blizzard")
    ) {
      return "snowy";
    }
    if (text.includes("fog") || text.includes("mist") || text.includes("haze")) {
      return "foggy";
    }

    return isVisualDay ? "sunny" : "clear";
  };

  const bgType = getBackgroundType();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = canvas.offsetWidth);
    let height = (canvas.height = canvas.offsetHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth;
      height = canvas.height = canvas.offsetHeight;
    };

    window.addEventListener("resize", handleResize);

    // Twinkling Star class for clear nights
    class Star {
      x: number;
      y: number;
      size: number;
      baseOpacity: number;
      speed: number;
      phase: number;

      constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * (height * 0.75);
        this.size = 0.5 + Math.random() * 1.5;
        this.baseOpacity = 0.2 + Math.random() * 0.7;
        this.speed = 0.01 + Math.random() * 0.03;
        this.phase = Math.random() * Math.PI * 2;
      }

      update() {
        this.phase += this.speed;
      }

      draw(c: CanvasRenderingContext2D) {
        const opacity = this.baseOpacity * (0.4 + Math.sin(this.phase) * 0.6);
        c.beginPath();
        c.fillStyle = `rgba(255, 255, 255, ${opacity})`;
        c.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Advanced Rain Drop with trail and wind slant
    class RainDrop {
      x: number;
      y: number;
      length: number;
      speed: number;
      opacity: number;
      thickness: number;

      constructor() {
        this.x = Math.random() * (width + 100) - 50;
        this.y = Math.random() * -height;
        this.length = 20 + Math.random() * 25;
        this.speed = 14 + Math.random() * 9;
        this.opacity = 0.2 + Math.random() * 0.3;
        this.thickness = 0.8 + Math.random() * 0.8;
      }

      update() {
        this.y += this.speed;
        this.x += 1.8; // angled slant representing wind vectors
        if (this.y > height) {
          this.y = Math.random() * -40;
          this.x = Math.random() * (width + 100) - 50;
          this.speed = 14 + Math.random() * 9;
        }
      }

      draw(c: CanvasRenderingContext2D) {
        c.beginPath();
        const grad = c.createLinearGradient(this.x, this.y, this.x + 1.8, this.y + this.length);
        if (bgType === "rainy") {
          // Glowing blueish-white rain to pop on the black backdrop
          grad.addColorStop(0, "rgba(56, 189, 248, 0)");
          grad.addColorStop(1, `rgba(186, 230, 253, ${this.opacity * 1.6})`);
        } else if (bgType === "stormy") {
          // Gray weather rain
          grad.addColorStop(0, "rgba(148, 163, 184, 0)");
          grad.addColorStop(1, `rgba(148, 163, 184, ${this.opacity * 1.2})`);
        } else if (isVisualDay) {
          grad.addColorStop(0, `rgba(71, 85, 105, 0)`);
          grad.addColorStop(1, `rgba(71, 85, 105, ${this.opacity})`);
        } else {
          grad.addColorStop(0, `rgba(186, 230, 253, 0)`);
          grad.addColorStop(1, `rgba(186, 230, 253, ${this.opacity * 1.2})`);
        }
        c.strokeStyle = grad;
        c.lineWidth = this.thickness;
        c.moveTo(this.x, this.y);
        c.lineTo(this.x + 1.8, this.y + this.length);
        c.stroke();
      }
    }

    // Wind Vector line for blustery/stormy conditions
    class WindLine {
      x: number;
      y: number;
      length: number;
      speed: number;
      opacity: number;

      constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.length = 80 + Math.random() * 120;
        this.speed = 5 + Math.random() * 8;
        this.opacity = 0.05 + Math.random() * 0.08;
      }

      update() {
        this.x += this.speed;
        if (this.x > width) {
          this.x = -this.length;
          this.y = Math.random() * height;
        }
      }

      draw(c: CanvasRenderingContext2D) {
        c.beginPath();
        const grad = c.createLinearGradient(this.x, this.y, this.x + this.length, this.y);
        grad.addColorStop(0, "rgba(255, 255, 255, 0)");
        grad.addColorStop(0.5, isVisualDay ? `rgba(100, 116, 139, ${this.opacity})` : `rgba(255, 255, 255, ${this.opacity})`);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        c.strokeStyle = grad;
        c.lineWidth = 1;
        c.moveTo(this.x, this.y);
        c.lineTo(this.x + this.length, this.y);
        c.stroke();
      }
    }

    // Snow Flake with elegant side-to-side drift oscillations
    class SnowFlake {
      x: number;
      y: number;
      radius: number;
      density: number;
      opacity: number;
      speed: number;

      constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.radius = 1.2 + Math.random() * 3.5;
        this.density = Math.random() * 30;
        this.opacity = 0.3 + Math.random() * 0.55;
        this.speed = 1.0 + Math.random() * 1.4;
      }

      update(timeValue: number) {
        this.y += this.speed;
        this.x += Math.sin(timeValue * 0.015 + this.density) * 0.8;

        if (this.y > height) {
          this.y = -10;
          this.x = Math.random() * width;
        }
        if (this.x > width) this.x = 0;
        else if (this.x < 0) this.x = width;
      }

      draw(c: CanvasRenderingContext2D) {
        c.beginPath();
        c.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;
        c.arc(this.x, this.y, this.radius, 0, Math.PI * 2, true);
        c.fill();
      }
    }

    // Ambient floating particles representing dust, pollen or fog specs
    class FloatingParticle {
      x: number;
      y: number;
      radius: number;
      speedY: number;
      speedX: number;
      opacity: number;

      constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.radius = 0.8 + Math.random() * 2.5;
        this.speedY = -(0.1 + Math.random() * 0.3);
        this.speedX = (Math.random() * 2 - 1) * 0.15;
        this.opacity = 0.08 + Math.random() * 0.22;
      }

      update() {
        this.y += this.speedY;
        this.x += this.speedX;

        if (this.y < 0) {
          this.y = height + 10;
          this.x = Math.random() * width;
        }
        if (this.x < 0 || this.x > width) {
          this.speedX = -this.speedX;
        }
      }

      draw(c: CanvasRenderingContext2D) {
        c.beginPath();
        c.fillStyle = isVisualDay
          ? `rgba(148, 163, 184, ${this.opacity})`
          : `rgba(255, 255, 255, ${this.opacity})`;
        c.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Cloud layers for cloudy or foggy overcast feel
    class CloudLayer {
      x: number;
      y: number;
      radius: number;
      speed: number;
      opacity: number;

      constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * (height * 0.45);
        this.radius = 120 + Math.random() * 150;
        this.speed = 0.08 + Math.random() * 0.12;
        this.opacity = isVisualDay ? 0.03 : 0.015;
      }

      update() {
        this.x += this.speed;
        if (this.x - this.radius > width) {
          this.x = -this.radius;
        }
      }

      draw(c: CanvasRenderingContext2D) {
        const gradient = c.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.radius);
        if (isVisualDay) {
          gradient.addColorStop(0, `rgba(255, 255, 255, ${this.opacity})`);
          gradient.addColorStop(0.6, `rgba(241, 245, 249, ${this.opacity * 0.5})`);
          gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
        } else {
          gradient.addColorStop(0, `rgba(148, 163, 184, ${this.opacity})`);
          gradient.addColorStop(0.6, `rgba(71, 85, 105, ${this.opacity * 0.3})`);
          gradient.addColorStop(1, "rgba(71, 85, 105, 0)");
        }
        c.beginPath();
        c.fillStyle = gradient;
        c.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Initialize Particles
    const stars: Star[] = Array.from({ length: 80 }).map(() => new Star());
    const rainCount = bgType === "stormy" ? 150 : 80;
    const rainDrops: RainDrop[] = Array.from({ length: rainCount }).map(() => new RainDrop());
    const snowFlakes: SnowFlake[] = Array.from({ length: 90 }).map(() => new SnowFlake());
    const particles: FloatingParticle[] = Array.from({ length: 35 }).map(() => new FloatingParticle());
    const clouds: CloudLayer[] = Array.from({ length: 7 }).map(() => new CloudLayer());
    const windLines: WindLine[] = Array.from({ length: 6 }).map(() => new WindLine());

    let stormLightningChance = 0.007;
    let lightningDuration = 0;
    let lightningIntensity = 0;
    let time = 0;

    // Animation Loop
    const render = () => {
      time++;
      ctx.clearRect(0, 0, width, height);

      // 1. Draw Background Sky Gradient based on selected theme & weather type
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);

      if (bgType === "sunny") {
        // High-contrast, deeply saturated, professional daylight-to-sunset gradient
        // This avoids washing out or "merging" with white overlays, maintaining perfect card readability
        if (isVisualDay) {
          skyGrad.addColorStop(0, "#075985"); // sky-800: Deep rich blue
          skyGrad.addColorStop(0.5, "#0284c7"); // sky-600: Daylight sky blue
          skyGrad.addColorStop(1, "#ea580c"); // orange-600: Saturation-rich amber-orange horizon
        } else {
          skyGrad.addColorStop(0, "#030712"); // deep space black
          skyGrad.addColorStop(0.6, "#0f172a"); // space slate
          skyGrad.addColorStop(1, "#1e1b4b"); // midnight violet-blue
        }
      } else if (bgType === "rainy") {
        // Pure black for rainy days
        skyGrad.addColorStop(0, "#020617"); // slate-950
        skyGrad.addColorStop(0.5, "#090d16");
        skyGrad.addColorStop(1, "#0f172a"); // slate-900
      } else if (bgType === "stormy") {
        // Gray weather for storm & thunder
        skyGrad.addColorStop(0, "#1e293b"); // slate-800
        skyGrad.addColorStop(0.5, "#334155"); // slate-700
        skyGrad.addColorStop(1, "#475569"); // slate-600
      } else if (bgType === "snowy") {
        // Snowy winter sky
        skyGrad.addColorStop(0, "#334155"); // slate-700
        skyGrad.addColorStop(0.6, "#475569"); // slate-600
        skyGrad.addColorStop(1, "#64748b"); // slate-500
      } else {
        // Fallback or clear/cloudy/foggy
        if (isVisualDay) {
          if (bgType === "foggy") {
            skyGrad.addColorStop(0, "#475569"); // slate-600
            skyGrad.addColorStop(1, "#64748b"); // slate-500: Deep fog
          } else { // Cloudy / Clear day fallback
            skyGrad.addColorStop(0, "#0284c7"); // sky-600: Vivid blue
            skyGrad.addColorStop(0.6, "#0369a1"); // sky-700
            skyGrad.addColorStop(1, "#075985"); // sky-800
          }
        } else {
          if (bgType === "clear") {
            skyGrad.addColorStop(0, "#030712");
            skyGrad.addColorStop(0.6, "#0f172a");
            skyGrad.addColorStop(1, "#1e293b");
          } else { // Cloudy / Foggy night fallback
            skyGrad.addColorStop(0, "#020617");
            skyGrad.addColorStop(0.7, "#0b1329");
            skyGrad.addColorStop(1, "#111a36");
          }
        }
      }

      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Clear Night Star Field
      if (!isVisualDay && (bgType === "clear" || bgType === "sunny" || bgType === "cloudy")) {
        stars.forEach((star) => {
          star.update();
          star.draw(ctx);
        });
      }

      // 3. Yellow Orange Waves for Sunny Days
      if (bgType === "sunny") {
        // 4 overlapping beautiful warm fluid waves
        const waveCount = 4;
        const waveColors = [
          "rgba(251, 191, 36, 0.04)", // extremely subtle amber-400
          "rgba(245, 158, 11, 0.03)", // subtle amber-500
          "rgba(249, 115, 22, 0.02)", // very subtle orange-500
          "rgba(253, 224, 71, 0.04)"  // very subtle yellow-300
        ];

        for (let w = 0; w < waveCount; w++) {
          ctx.beginPath();
          ctx.fillStyle = waveColors[w];
          
          const speed = 0.004 + w * 0.002;
          const amplitude = 15 + w * 5;
          const frequency = 0.0015 + w * 0.0005;
          const yOffset = height * 0.82 + w * 15; // Kept elegantly low at the bottom of the screen

          ctx.moveTo(0, height);
          for (let x = 0; x <= width; x += 8) {
            const y = yOffset + Math.sin(x * frequency + time * speed) * amplitude + Math.cos(x * frequency * 0.4 - time * speed * 0.7) * (amplitude * 0.35);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fill();
        }

        // Draw a gorgeous glowing sun
        const sunRadius = 160 + Math.sin(time * 0.01) * 15;
        const sunGrad = ctx.createRadialGradient(
          width * 0.82,
          height * 0.18,
          0,
          width * 0.82,
          height * 0.18,
          sunRadius
        );
        sunGrad.addColorStop(0, "rgba(251, 146, 60, 0.35)"); // warm glowing orange
        sunGrad.addColorStop(0.4, "rgba(253, 224, 71, 0.15)"); // yellow
        sunGrad.addColorStop(1, "rgba(253, 224, 71, 0)");
        
        ctx.beginPath();
        ctx.fillStyle = sunGrad;
        ctx.arc(width * 0.82, height * 0.18, sunRadius, 0, Math.PI * 2);
        ctx.fill();

        // High-contrast, sharp solid sun disk core for professional aesthetic
        ctx.beginPath();
        ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
        ctx.arc(width * 0.82, height * 0.18, 28, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Storm Lightning Branching Flashes
      if (bgType === "stormy") {
        if (lightningDuration > 0) {
          lightningDuration--;
          if (lightningDuration === 0) {
            lightningIntensity = 0;
          } else {
            // Draw pure flash overlay
            ctx.fillStyle = `rgba(224, 242, 254, ${lightningIntensity * (lightningDuration / 15)})`;
            ctx.fillRect(0, 0, width, height);

            // Draw a subtle random lightning fork branch
            if (lightningDuration > 5) {
              ctx.beginPath();
              ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
              ctx.lineWidth = 2.5;
              let lx = width * 0.3 + Math.random() * (width * 0.4);
              let ly = 0;
              ctx.moveTo(lx, ly);
              for (let i = 0; i < 5; i++) {
                lx += (Math.random() - 0.5) * 45;
                ly += height * 0.15;
                ctx.lineTo(lx, ly);
              }
              ctx.stroke();
            }
          }
        } else if (Math.random() < stormLightningChance) {
          lightningDuration = 12 + Math.floor(Math.random() * 12);
          lightningIntensity = 0.45 + Math.random() * 0.45;
        }
      }

      // 5. Blustery Wind lines for storm or rain
      if (bgType === "stormy" || bgType === "rainy") {
        windLines.forEach((line) => {
          line.update();
          line.draw(ctx);
        });
      }

      // 6. Draw Ambient Clouds
      if (bgType === "cloudy" || bgType === "rainy" || bgType === "stormy" || bgType === "foggy") {
        clouds.forEach((cloud) => {
          cloud.update();
          cloud.draw(ctx);
        });
      }

      // 7. Render environmental active particles
      if (bgType === "rainy" || bgType === "stormy") {
        rainDrops.forEach((drop) => {
          drop.update();
          drop.draw(ctx);
        });
      } else if (bgType === "snowy") {
        snowFlakes.forEach((flake) => {
          flake.update(time);
          flake.draw(ctx);
        });

        // Beautiful snowy terrain/hills drawing at the bottom
        ctx.beginPath();
        ctx.fillStyle = "rgba(71, 85, 105, 0.25)"; // Soft slate frosty shadow
        ctx.moveTo(0, height);
        ctx.quadraticCurveTo(width * 0.35, height - 30, width * 0.7, height - 12);
        ctx.quadraticCurveTo(width * 0.85, height - 5, width, height - 22);
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.fillStyle = "rgba(255, 255, 255, 0.15)"; // Soft snowy drift highlight
        ctx.moveTo(0, height);
        ctx.quadraticCurveTo(width * 0.2, height - 15, width * 0.5, height - 20);
        ctx.quadraticCurveTo(width * 0.8, height - 8, width, height - 15);
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fill();
      }

      // Subtle atmospheric dust particles drifting for a premium, high-fidelity responsive experience
      particles.forEach((p) => {
        p.update();
        p.draw(ctx);
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
    };
  }, [bgType, isVisualDay]);

  return (
    <canvas
      id="weather-background-canvas"
      ref={canvasRef}
      className="fixed inset-0 w-full h-full z-0 object-cover pointer-events-none transition-all duration-1000"
    />
  );
}
