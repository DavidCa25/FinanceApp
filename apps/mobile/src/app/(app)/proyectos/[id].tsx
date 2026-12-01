import { router, useLocalSearchParams } from 'expo-router';
import { ProjectDetailScreen } from '@/features/projects';

export default function ProjectDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProjectDetailScreen id={id ?? ''} onBack={() => router.back()} />;
}
