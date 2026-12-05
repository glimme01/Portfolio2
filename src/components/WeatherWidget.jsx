// src/components/WeatherWidget.jsx
// Kompaktes Wetter-Widget für MOOLS: Wetterdaten via Open-Meteo API (ohne API-Key)
// Automatische Geolocation mit Fallback (z. B. Berlin) und Caching

import React, { useState, useEffect, useCallback } from 'react';

// WMO Weather Interpretation Codes (WW)
const WMO_MAP = {
  0: { label: 'Klar', icon: '☀️', nightIcon: '🌙' },
  1: { label: 'Meist heiter', icon: '🌤️', nightIcon: '☁️' },
  2: { label: 'Teilweise bewölkt', icon: '⛅', nightIcon: '☁️' },
  3: { label: 'Bedeckt', icon: '☁️', nightIcon: '☁️' },
  45: { label: 'Nebel', icon: '🌫️', nightIcon: '🌫️' },
  48: { label: 'Raureif-Nebel', icon: '🌫️', nightIcon: '🌫️' },
  51: { label: 'Leichter Niesel', icon: '🌦️', nightIcon: '🌧️' },
  53: { label: 'Mäßiger Niesel', icon: '🌧️', nightIcon: '🌧️' },
  55: { label: 'Dichter Niesel', icon: '🌧️', nightIcon: '🌧️' },
  61: { label: 'Leichter Regen', icon: '🌦️', nightIcon: '🌧️' },
  63: { label: 'Regen', icon: '🌧️', nightIcon: '🌧️' },
  65: { label: 'Starker Regen', icon: '🌧️', nightIcon: '🌧️' },
  71: { label: 'Leichter Schnee', icon: '🌨️', nightIcon: '🌨️' },
  73: { label: 'Schneefall', icon: '❄️', nightIcon: '❄️' },
  75: { label: 'Dichter Schnee', icon: '❄️', nightIcon: '❄️' },
  77: { label: 'Schneegriesel', icon: '❄️', nightIcon: '❄️' },
  80: { label: 'Regenschauer', icon: '🌦️', nightIcon: '🌧️' },
  81: { label: 'Starke Schauer', icon: '🌧️', nightIcon: '🌧️' },
  82: { label: 'Wolkenbruch', icon: '⛈️', nightIcon: '⛈️' },
  85: { label: 'Schneeschauer', icon: '🌨️', nightIcon: '🌨️' },
  86: { label: 'Starker Schneeschauer', icon: '❄️', nightIcon: '❄️' },
  95: { label: 'Gewitter', icon: '⛈️', nightIcon: '⛈️' },
  96: { label: 'Gewitter mit Hagel', icon: '⛈️', nightIcon: '⛈️' },
  99: { label: 'Starkes Hagelgewitter', icon: '⛈️', nightIcon: '⛈️' },
};

export default function WeatherWidget({ compact = false, floating = false }) {
  const [weather, setWeather] = useState(() => {
    try {
      const cached = localStorage.getItem('mools_weather_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        // 20 Minuten Cache gültig
        if (Date.now() - parsed.timestamp < 20 * 60 * 1000) {
          return parsed.data;
        }
      }
    } catch {
      // Kein Cache verfügbar
    }
    return null;
  });
  const [loading, setLoading] = useState(!weather);
  const [error, setError] = useState(false);

  const fetchWeatherData = useCallback(async (lat, lon, name = 'Standort') => {
    try {
      setLoading(true);
      setError(false);
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&timezone=auto`
      );
      if (!res.ok) throw new Error('Wetter-API nicht erreichbar');
      const data = await res.json();
      const current = data.current;

      const weatherObj = {
        temp: Math.round(current.temperature_2m),
        feelsLike: Math.round(current.apparent_temperature),
        humidity: current.relative_humidity_2m,
        wind: Math.round(current.wind_speed_10m),
        code: current.weather_code,
        isDay: current.is_day === 1,
        locName: name,
      };

      setWeather(weatherObj);

      try {
        localStorage.setItem('mools_weather_cache', JSON.stringify({
          timestamp: Date.now(),
          data: weatherObj,
        }));
      } catch {
        // Speichern optional
      }
    } catch (err) {
      console.warn('Wetterabruf fehlgeschlagen:', err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Wenn schon gültiger Cache da ist, nicht sofort neu anfragen
    if (weather) return;
    // Auf dem Handy ist das Widget per CSS ausgeblendet: dort keine Standortabfrage auslösen
    if (window.matchMedia(floating ? '(max-width: 768px)' : '(max-width: 600px)').matches) return;

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          fetchWeatherData(pos.coords.latitude, pos.coords.longitude, 'Vor Ort');
        },
        () => {
          // Fallback auf Berlin
          fetchWeatherData(52.52, 13.405, 'Berlin');
        },
        { timeout: 6000 }
      );
    } else {
      fetchWeatherData(52.52, 13.405, 'Berlin');
    }
  }, [fetchWeatherData]); // eslint-disable-line

  if (error && !weather) {
    return null;
  }

  const wmoInfo = weather ? WMO_MAP[weather.code] || { label: 'Heiter', icon: '🌤️', nightIcon: '🌙' } : null;
  const currentIcon = weather ? (weather.isDay ? wmoInfo.icon : (wmoInfo.nightIcon || wmoInfo.icon)) : '🌤️';

  return (
    <div
      className={`weather-badge ${compact ? 'weather-badge--compact' : ''} ${floating ? 'weather-floating-widget' : ''}`}
      title={
        weather
          ? `${weather.locName}: ${weather.temp}°C (${wmoInfo.label}), Gefühlt: ${weather.feelsLike}°C, Wind: ${weather.wind} km/h`
          : 'Wetter lädt...'
      }
      role="status"
      aria-label="Aktuelles Wetter"
    >
      {loading && !weather ? (
        <span className="weather-loading-text">Wetter...</span>
      ) : weather ? (
        <>
          <span className="weather-icon" aria-hidden="true">{currentIcon}</span>
          <span className="weather-temp">{weather.temp}°C</span>
          <span className="weather-loc">{weather.locName}</span>
        </>
      ) : null}
    </div>
  );
}
