import { ELEVATION_SAMPLE_COUNT } from '../constants/maps';
import type { ElevationProfileSummary } from '../types/routing';
import { buildElevationProfile, downsamplePath } from '../utils/formatters';

export async function fetchElevationProfileAlongPath(
  ElevationServiceClass: typeof google.maps.ElevationService,
  path: google.maps.LatLngLiteral[],
): Promise<ElevationProfileSummary> {
  if (path.length < 2) {
    return buildElevationProfile([]);
  }

  const service = new ElevationServiceClass();
  const compactPath = downsamplePath(path, 60);
  const { results } = await service.getElevationAlongPath({
    path: compactPath,
    samples: ELEVATION_SAMPLE_COUNT,
  });

  return buildElevationProfile(results ?? []);
}
