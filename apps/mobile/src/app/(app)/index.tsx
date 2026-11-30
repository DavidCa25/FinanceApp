import { useSession } from '@/features/auth';
import { HomeScreen } from '@/features/home';

export default function HomeRoute() {
  const session = useSession();
  if (session.status !== 'signed-in') return null;
  return <HomeScreen user={session.session.user} />;
}
