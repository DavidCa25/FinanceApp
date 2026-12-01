import { router } from 'expo-router';
import { ProjectsScreen } from '@/features/projects';

export default function ProjectsRoute() {
  return (
    <ProjectsScreen
      onBack={() => router.back()}
      onOpen={(id) => router.push({ pathname: '/proyectos/[id]', params: { id } })}
    />
  );
}
