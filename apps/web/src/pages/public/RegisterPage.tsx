import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { AuthUserDTO } from '@neqtra/types';
import { api, ApiClientError } from '../../lib/api';
import { useAuthStore } from '../../store/auth';
import { useToastStore } from '../../store/toast';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Primitives';

const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  organizationName: z.string().min(2, 'Organization name is required'),
  email: z.string().email('Enter a valid work email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const pushToast = useToastStore((s) => s.push);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: RegisterForm) => {
    setServerError(null);
    try {
      const data = await api.post<{
        user: AuthUserDTO;
        accessToken: string;
        refreshToken: string;
      }>('/auth/register', values);
      setSession(data);
      pushToast({
        title: 'Workspace created',
        description: `Welcome to Neqtra AI, ${data.user.fullName}. Let's set up your first agent.`,
        variant: 'success',
      });
      navigate('/app/setup');
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to create account');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-[#F8F9FB] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-display font-bold text-[#111827]">
            Create your Neqtra AI account
          </h1>
          <p className="text-xs text-[#6B7280] mt-1">
            Provision an isolated multi-tenant workspace in seconds.
          </p>
        </div>

        <Card className="p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                {serverError}
              </div>
            )}
            <Input
              label="Full Name"
              placeholder="Alex Rivera"
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <Input
              label="Organization / Agency Name"
              placeholder="Acme Revenue Labs"
              error={errors.organizationName?.message}
              {...register('organizationName')}
            />
            <Input
              label="Work Email"
              type="email"
              placeholder="alex@acmelabs.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type="password"
              placeholder="At least 8 characters"
              error={errors.password?.message}
              {...register('password')}
            />
            <Button type="submit" loading={isSubmitting} className="w-full">
              Create Workspace
            </Button>
          </form>
        </Card>

        <p className="text-xs text-center text-[#6B7280] mt-5">
          Already have an account?{' '}
          <Link to="/login" className="text-[#111827] font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
