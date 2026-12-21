'use client';

import { useEffect, useState } from 'react';
import { Clock, Globe } from 'lucide-react';
import { formatUtcOffset } from '@/lib/constants';
import type { TimeZoneData } from '@/lib/types';

interface TimeZoneHubProps {
  destinationName: string;
  timeZone: TimeZoneData | null;
  loading?: boolean;
}

function computeLocalClock(timeZone: TimeZoneData | null, nowMs: number): string {
  if (!timeZone) {
    return '--:--:--';
  }

  if (timeZone.source === 'timezone-api' && timeZone.timeZoneId && timeZone.timeZoneId !== 'UTC') {
    try {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: timeZone.timeZoneId,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date(nowMs));
    } catch {
      // Fall through to offset math
    }
  }

  const shifted = new Date(nowMs + (timeZone.rawOffset + timeZone.dstOffset) * 1000);
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const ss = String(shifted.getUTCSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function TimeZoneHub({ destinationName, timeZone, loading }: TimeZoneHubProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const totalOffset = timeZone ? timeZone.rawOffset + timeZone.dstOffset : null;
  const offsetLabel = totalOffset !== null ? formatUtcOffset(totalOffset) : 'UTC';
  const localClock = computeLocalClock(timeZone, nowMs);

  return (
    <div
      className="timezone-hub"
      data-testid="timezone-hub"
      title={
        timeZone
          ? `${timeZone.timeZoneName} (${timeZone.timeZoneId})`
          : `Local time for ${destinationName}`
      }
    >
      <div className="timezone-hub-icon">
        <Clock size={15} />
      </div>
      <div className="timezone-hub-text">
        <div className="timezone-hub-top">
          <span className="timezone-clock" suppressHydrationWarning>
            {loading ? 'Syncing…' : localClock}
          </span>
          <span className="timezone-offset-badge">{offsetLabel}</span>
        </div>
        <div className="timezone-hub-sub">
          <Globe size={11} />
          <span>
            {timeZone
              ? `${timeZone.timeZoneName} · ${timeZone.timeZoneId}`
              : `${destinationName} Time Zone`}
          </span>
        </div>
      </div>
    </div>
  );
}
