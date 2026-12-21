'use client';

import { useMemo } from 'react';
import { MapsSetup } from '@googlemaps/react';

interface MapsClientSetupProps {
  apiKey: string;
}

export function MapsClientSetup({ apiKey }: MapsClientSetupProps) {
  const options = useMemo(
    () => ({
      key: apiKey,
      v: 'weekly' as const,
      language: 'en',
      region: 'US',
      solutionChannel: 'gmp_git_agentsamples_v1.0.0',
    }),
    [apiKey]
  );

  return <MapsSetup options={options} />;
}
