import { router } from 'expo-router';
import { CategoriesScreen } from '@/features/closing';

export default function CategoriesRoute() {
  return <CategoriesScreen onBack={() => router.back()} />;
}
