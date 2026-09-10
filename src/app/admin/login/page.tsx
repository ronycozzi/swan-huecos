import { AdminLoginForm } from '@/app/admin/login/admin-login-form';

export default async function AdminLoginPage({ searchParams }: PageProps<'/admin/login'>) {
  const params = await searchParams;
  const callbackUrl = typeof params.callbackUrl === 'string' ? params.callbackUrl : '';

  return <AdminLoginForm callbackUrl={callbackUrl} />;
}
