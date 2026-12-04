import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import type { HourlyForecast } from '../../domain/forecast/forecastTypes';
import { getHourlyForecast } from '../../services/forecast/getHourlyForecast';

type ForecastRequestState = {
  locationKey: string | null;
  forecast: HourlyForecast | null;
  failed: boolean;
  loading: boolean;
};

export type HourlyForecastState = {
  forecast: HourlyForecast | null;
  error: string | null;
  loading: boolean;
  retry: () => void;
  currentTime: number;
};

// Own this hook once in the app root so tab changes reuse the same request and data.
export function useHourlyForecast(
  latitude: number | undefined,
  longitude: number | undefined,
): HourlyForecastState {
  const [state, setState] = useState<ForecastRequestState>({
    locationKey: null, forecast: null, failed: false, loading: false,
  });
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [retryCount, setRetryCount] = useState(0);
  const retry = useCallback(() => setRetryCount((count) => count + 1), []);
  const locationKey = latitude === undefined || longitude === undefined
    ? null : latitude + ',' + longitude;
  const refreshSlot = Math.floor(currentTime / (15 * 60_000));

  useEffect(() => {
    const updateTime = () => setCurrentTime(Date.now());
    const timer = setInterval(updateTime, 60_000);
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') updateTime();
    });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []);

  useEffect(() => {
    if (latitude === undefined || longitude === undefined || locationKey === null) return;
    const controller = new AbortController();
    const requestLatitude = latitude;
    const requestLongitude = longitude;
    // Retain results during same-location refreshes, never across location changes.
    setState((previous) => ({
      locationKey,
      forecast: previous.locationKey === locationKey ? previous.forecast : null,
      failed: false,
      loading: true,
    }));

    async function loadForecast() {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const result = await getHourlyForecast(requestLatitude, requestLongitude, controller.signal);
          if (!controller.signal.aborted) {
            setState({ locationKey, forecast: result, failed: false, loading: false });
          }
          return;
        } catch (cause) {
          if (controller.signal.aborted) return;
          if (__DEV__) {
            console.warn(attempt === 0 ? '[forecast] Request failed; retrying.' : '[forecast] Retry failed.', cause);
          }
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 700));
            if (controller.signal.aborted) return;
          } else {
            setState((previous) => ({ ...previous, failed: true, loading: false }));
          }
        }
      }
    }

    void loadForecast();
    return () => controller.abort();
  }, [latitude, longitude, locationKey, refreshSlot, retryCount]);

  // Mask a previous location synchronously, before the request effect runs.
  const matchesLocation = locationKey !== null && state.locationKey === locationKey;
  const snapshot = matchesLocation ? state.forecast : null;
  const currentHour = Math.floor(currentTime / 3_600_000) * 3600;
  const forecast = useMemo(() => snapshot ? {
    ...snapshot,
    // Retained data must still move past/current highlights as the clock advances.
    hours: snapshot.hours.map((hour) => ({
      ...hour,
      period: hour.time < currentHour ? 'past' as const : hour.time === currentHour ? 'now' as const : 'future' as const,
    })),
  } : null, [snapshot, currentHour]);

  return {
    forecast,
    error: matchesLocation && state.failed
      ? forecast ? 'Could not refresh the forecast. Showing the last loaded forecast.' : 'Could not load the forecast. Try again.'
      : null,
    loading: locationKey !== null && (!matchesLocation || state.loading),
    retry,
    currentTime,
  };
}
