import { useVideoPlayer, VideoView } from 'expo-video';
export default function VehicleVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return <VideoView player={player} style={{ width: '100%', height: 220 }} nativeControls />;
}
