export function redirectSystemPath({
  path,
  initial,
}: { path: string; initial: boolean }) {
  if (path.includes('auth')) {
    return '/auth';
  }

  const vehiclePath = path.match(/(?:^|\/)vehicle\/([^/?#]+)/);
  if (vehiclePath) return `/vehicle/${vehiclePath[1]}`;
  return '/';
}
