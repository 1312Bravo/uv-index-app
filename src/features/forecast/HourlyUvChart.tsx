import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { getUvForecastAtTime } from '../../domain/forecast/getUvForecastAtTime';
import { getHourlyUvGuidance } from '../../domain/guidance/getHourlyUvGuidance';
import { SourceAttribution } from '../../ui/SourceAttribution';
import { uiColors, uiType } from '../../ui/visualStyle';
import { ForecastError } from './ForecastError';
import { HourlyUvGuidance } from './HourlyUvGuidance';
import { OutlookTimeSelector, type DailySummaryRange, type OutlookTimeMode } from './OutlookTimeSelector';
import { DailyUvOutlook } from './DailyUvOutlook';
import { getForecastHourForTime, getOutlookTimeSlots } from './getOutlookTimeSlots';
import { useHourlyForecast } from './useHourlyForecast';
import { HourlyUvBarChart } from './HourlyUvBarChart';
import type { LocationCoordinates } from '../../domain/location/locationTypes';
import { useCurrentAirQuality } from '../airQuality/useCurrentAirQuality';

type Props = {
  latitude: number;
  longitude: number;
  onTimezoneChange: (timeZone: string, forecastPoint: LocationCoordinates | null) => void;
};

const INITIAL_SCROLL_HOURS = 2;

export function HourlyUvChart({ latitude, longitude, onTimezoneChange }: Props) {
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [timeMode, setTimeMode] = useState<OutlookTimeMode>('now');
  const [dailyDayOffset, setDailyDayOffset] = useState<0 | 1>(0);
  const [dailySummaryRange, setDailySummaryRange] = useState<DailySummaryRange>('remaining-day');
  const [selectedTime, setSelectedTime] = useState<number | null>(null);
  const [scrollTarget, setScrollTarget] = useState<{ time: number } | undefined>();
  const refreshSlot = Math.floor(currentTime / (15 * 60_000));
  const airQualityRefreshSlot = Math.floor(currentTime / (60 * 60_000));
  const { forecast, error, loading, retry } = useHourlyForecast(
    latitude,
    longitude,
    'Could not load the UV forecast. Try another location or try again later.',
    refreshSlot,
  );
  const currentAirQuality = useCurrentAirQuality(latitude, longitude, airQualityRefreshSlot);
  const currentHour = forecast?.hours.find((hour) => hour.period === 'now');
  const currentUvSourceHour = forecast?.hours.find((hour) => hour.time * 1000 > currentTime);
  const customTimeSlots = useMemo(
    () => forecast ? getOutlookTimeSlots(forecast.hours, forecast.timezone, currentTime) : [],
    [currentTime, forecast],
  );
  // Chart labels are UV interval endpoints. A tap selects the first available
  // future custom time inside that interval, keeping the reading on that bar.
  const chartTimeSelections = useMemo(() => {
    const selections = new Map<number, number>();
    for (const slot of customTimeSlots) {
      const uv = forecast && getUvForecastAtTime(forecast.hours, slot.time);
      if (uv && !selections.has(uv.periodEnd)) selections.set(uv.periodEnd, slot.time);
    }
    return selections;
  }, [customTimeSlots, forecast]);
  const selectableHourTimes = useMemo(() => new Set(chartTimeSelections.keys()), [chartTimeSelections]);
  const selectedCustomTime = timeMode === 'custom'
    ? customTimeSlots.find((slot) => slot.time === selectedTime)?.time ?? customTimeSlots[0]?.time ?? null
    : null;
  const selectedHour = timeMode === 'now'
    ? currentHour
    : selectedCustomTime !== null && forecast
      ? getForecastHourForTime(forecast.hours, selectedCustomTime)
      : null;
  const customUvForecast = timeMode === 'custom' && selectedCustomTime !== null && forecast
    ? getUvForecastAtTime(forecast.hours, selectedCustomTime)
    : null;
  const guidanceUv = timeMode === 'now' ? selectedHour?.uv : customUvForecast?.uv;
  const hourlyGuidance = selectedHour && guidanceUv !== undefined
    ? getHourlyUvGuidance(
      guidanceUv,
      timeMode === 'now' ? selectedHour.cloudCover : selectedHour.hourlyCloudCover ?? selectedHour.cloudCover,
    )
    : null;
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!forecast) return;
    onTimezoneChange(forecast.timezone, forecast.forecastPoint);
  }, [forecast, onTimezoneChange]);

  return (
    <View style={styles.section}>
      {loading && <ActivityIndicator color={uiColors.accent} style={styles.loading} />}
      {error && <ForecastError message={error} onRetry={retry} />}
      {forecast && (
        <>
          <OutlookTimeSelector
            mode={timeMode}
            hours={forecast.hours}
            nowTime={currentTime}
            onSelectMode={(mode) => {
              setTimeMode(mode);
              if (mode === 'now') setScrollTarget(undefined);
              const selectedTimeIsAvailable = customTimeSlots.some((slot) =>
                slot.time === selectedTime,
              );
              if (mode === 'custom' && !selectedTimeIsAvailable) {
                const firstFutureSlot = customTimeSlots[0];
                if (firstFutureSlot) setSelectedTime(firstFutureSlot.time);
              }
            }}
            onSelectHour={(time) => {
              setSelectedTime(time);
              const uv = getUvForecastAtTime(forecast.hours, time);
              setScrollTarget(uv ? { time: uv.periodEnd } : undefined);
            }}
            selectedTime={selectedCustomTime}
            selectedDayOffset={dailyDayOffset}
            onSelectDay={setDailyDayOffset}
            timezone={forecast.timezone}
          />
          <View style={[styles.selectorDivider, timeMode === 'now' && styles.nowSelectorDivider]} />
          {timeMode === 'daily' ? (
            <DailyUvOutlook
              forecast={forecast}
              dayOffset={dailyDayOffset}
              summaryRange={dailySummaryRange}
              onSelectSummaryRange={setDailySummaryRange}
              latitude={latitude}
              longitude={longitude}
              now={currentTime / 1000}
              selectableTimes={selectableHourTimes}
              onSelectHour={(sourceTime) => {
                const customTime = chartTimeSelections.get(sourceTime);
                if (customTime === undefined) return;
                setSelectedTime(customTime);
                setTimeMode('custom');
                setScrollTarget({ time: sourceTime });
              }}
            />
          ) : (
            <>
              {hourlyGuidance && selectedHour && (
                <HourlyUvGuidance
                  guidance={hourlyGuidance}
                  estimateTime={forecast.currentConditionsTime}
                  forecastHourTime={timeMode === 'now' ? selectedHour.time : selectedCustomTime ?? selectedHour.time}
                  isCurrent={timeMode === 'now'}
                  uvPeriod={customUvForecast ? { start: customUvForecast.periodStart, end: customUvForecast.periodEnd } : undefined}
                  timezone={forecast.timezone}
                  currentAirQuality={{ ...currentAirQuality, selectedPoint: { latitude, longitude } }}
                  currentWeather={timeMode === 'now' ? {
                    temperature: selectedHour.temperature,
                    cloudCover: selectedHour.cloudCover,
                    windSpeed: selectedHour.windSpeed,
                    windGust: forecast.currentWindGust ?? null,
                    precipitation: forecast.currentPrecipitation,
                    precipitationInterval: forecast.currentPrecipitationInterval,
                    precipitationTime: forecast.currentPrecipitationTime,
                    timezone: forecast.timezone,
                  } : undefined}
                  forecastWeather={timeMode === 'custom' && selectedCustomTime !== null ? {
                    time: selectedHour.time,
                    temperature: selectedHour.temperature,
                    cloudCover: selectedHour.hourlyCloudCover ?? selectedHour.cloudCover,
                    precipitationProbability: selectedHour.precipitationProbability,
                    precipitation: selectedHour.precipitation,
                    windSpeed: selectedHour.windSpeed,
                    windGust: selectedHour.windGust,
                    timezone: forecast.timezone,
                  } : undefined}
                />
              )}
              {!hourlyGuidance && <Text style={styles.message}>UV estimate unavailable.</Text>}
              <Text style={styles.heading}><Text style={{ color: uiColors.accent }}>UV</Text> &amp; weather by hour</Text>
              <HourlyUvBarChart
                latitude={latitude}
                longitude={longitude}
                hours={forecast.hours}
                timezone={forecast.timezone}
                daylight={forecast.daylight}
                sunTime={timeMode === 'now'
                  ? currentTime / 1000
                  : selectedCustomTime ?? (selectedHour?.time ?? currentTime / 1000) + 1800}
                currentTime={currentTime}
                initialScrollHours={INITIAL_SCROLL_HOURS}
                showFullOutlook
                useHourlyForecast
                selectedHourTime={timeMode === 'now' ? currentUvSourceHour?.time : customUvForecast?.periodEnd}
                scrollTarget={scrollTarget}
                selectableHourTimes={selectableHourTimes}
                selectionHint="Show the hourly UV average for this interval in Custom time"
                onSelectHour={(time) => {
                  const customTime = chartTimeSelections.get(time);
                  if (customTime === undefined) return;
                  setSelectedTime(customTime);
                  setTimeMode('custom');
                  setScrollTarget({ time });
                }}
              />
            </>
          )}
          <SourceAttribution label="Forecast data by Open-Meteo" url="https://open-meteo.com/" />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24 },
  selectorDivider: {
    alignSelf: 'center',
    backgroundColor: uiColors.line,
    height: 1,
    marginBottom: 16,
    marginTop: 16,
    width: '84%',
  },
  nowSelectorDivider: { marginTop: 15 },
  heading: { color: uiColors.ink, fontSize: uiType.sectionHeading, fontWeight: '600', marginTop: 26, textAlign: 'center' },
  loading: { alignSelf: 'center', marginTop: 20 },
  message: { color: uiColors.faint, fontSize: 14, lineHeight: 20, marginTop: 16, textAlign: 'center' },
});
