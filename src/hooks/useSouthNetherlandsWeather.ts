import { useEffect, useState, useCallback } from 'react';

export interface CityWeather {
  name: string;
  region: string;
  temperature: number;
  precipitation: number;
  rain: number;
  weatherCode: number;
  isRaining: boolean;
}

export interface SouthNetherlandsWeatherState {
  status: 'loading' | 'ready' | 'error';
  cities: CityWeather[];
  primaryCity: CityWeather | null;
  isRainingLive: boolean;
  maxPrecipitationMm: number;
  updatedAt: string | null;
  refresh: () => void;
}

const LOCATIONS = [
  { name: 'Eindhoven', region: 'Noord-Brabant', lat: 51.4416, lon: 5.4697 },
  { name: 'Breda', region: 'Noord-Brabant', lat: 51.5719, lon: 4.7683 },
  { name: 'Maastricht', region: 'Limburg', lat: 50.8514, lon: 5.691 },
] as const;

// WMO codes representing drizzle, rain, showers, or thunderstorms
function isRainWeatherCode(code: number): boolean {
  return (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82) ||
    (code >= 95 && code <= 99)
  );
}

export function describeWeatherCodeDutch(code: number): string {
  if (code === 0) return 'Helder';
  if (code >= 1 && code <= 3) return 'Licht bewolkt';
  if (code === 45 || code === 48) return 'Nevelig';
  if (code >= 51 && code <= 57) return 'Motregen';
  if (code >= 61 && code <= 65) return 'Regen';
  if (code >= 66 && code <= 67) return 'IJzel';
  if (code >= 71 && code <= 77) return 'Sneeuw';
  if (code >= 80 && code <= 82) return 'Regenbuien';
  if (code >= 95) return 'Onweer & regen';
  return 'Bewolkt';
}

interface OpenMeteoCurrent {
  temperature_2m?: number;
  precipitation?: number;
  rain?: number;
  showers?: number;
  weather_code?: number;
}

interface OpenMeteoItem {
  current?: OpenMeteoCurrent;
}

export function useSouthNetherlandsWeather(): SouthNetherlandsWeatherState {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [cities, setCities] = useState<CityWeather[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const fetchWeather = useCallback(async () => {
    setStatus((prev) => (prev === 'ready' ? 'ready' : 'loading'));
    try {
      const lats = LOCATIONS.map((l) => l.lat).join(',');
      const lons = LOCATIONS.map((l) => l.lon).join(',');
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,precipitation,rain,showers,weather_code&timezone=Europe%2FAmsterdam`;

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Weerdata niet beschikbaar (${response.status})`);
      }

      const raw: OpenMeteoItem[] | OpenMeteoItem = await response.json();
      const list = Array.isArray(raw) ? raw : [raw];

      const parsed: CityWeather[] = LOCATIONS.map((loc, idx) => {
        const current = list[idx]?.current;
        const precipitation = Number(current?.precipitation ?? 0);
        const rain = Number(current?.rain ?? 0) + Number(current?.showers ?? 0);
        const weatherCode = Number(current?.weather_code ?? 0);
        const temperature = Number(current?.temperature_2m ?? 11);

        return {
          name: loc.name,
          region: loc.region,
          temperature,
          precipitation,
          rain,
          weatherCode,
          isRaining: precipitation > 0.05 || rain > 0.05 || isRainWeatherCode(weatherCode),
        };
      });

      setCities(parsed);
      setStatus('ready');
      setUpdatedAt(
        new Intl.DateTimeFormat('nl-NL', {
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date())
      );
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    fetchWeather();
    const interval = window.setInterval(fetchWeather, 10 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [fetchWeather]);

  const rainingCity = cities.find((c) => c.isRaining) ?? null;
  const primaryCity = rainingCity ?? cities[0] ?? null;
  const isRainingLive = cities.some((c) => c.isRaining);
  const maxPrecipitationMm = cities.reduce(
    (max, city) => Math.max(max, city.precipitation, city.rain),
    0
  );

  return {
    status,
    cities,
    primaryCity,
    isRainingLive,
    maxPrecipitationMm,
    updatedAt,
    refresh: fetchWeather,
  };
}
