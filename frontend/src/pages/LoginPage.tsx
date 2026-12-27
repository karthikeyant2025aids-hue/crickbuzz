import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { loginSchema, type LoginInput } from '@krikbuzz/shared';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../services/api';
import { BrandMark } from '../components/common/BrandMark';
import { Card } from '../components/common/UI';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPw, setShowPw] = useState(false);

  const from = (location.state as { from?: string } | null)?.from || '/';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data: LoginInput) => {
    try {
      await login(data.email, data.password);
      toast.push('Welcome back to Krikbuzz Live!', 'success');
      navigate(from, { replace: true });
    } catch (err) {
      toast.push(extractApiError(err, 'Invalid email or password'), 'error');
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="mb-6 flex justify-center">
        <BrandMark size={44} />
      </div>
      <Card className="p-6 sm:p-7">
        <h1 className="text-xl font-extrabold text-[#F1F5FF]">Log in to your account</h1>
        <p className="mt-1 text-sm text-[#A8B5D1]">
          Predict overs, climb leaderboards, and chat live with fans.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-bold text-[#F1F5FF]">
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              {...register('email')}
              className="w-full rounded-xl border border-[#A8B5D1]/20 bg-[#111936] px-3.5 py-2.5 text-sm text-[#F1F5FF] placeholder:text-[#A8B5D1]/55 focus:border-[#00E5FF] focus:outline-none"
              placeholder="you@example.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs font-medium text-[#FF4D6D]">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-bold text-[#F1F5FF]">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                {...register('password')}
                className="w-full rounded-xl border border-[#A8B5D1]/20 bg-[#111936] px-3.5 py-2.5 pr-10 text-sm text-[#F1F5FF] placeholder:text-[#A8B5D1]/55 focus:border-[#00E5FF] focus:outline-none"
                placeholder="Enter your password"
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A8B5D1] hover:text-[#00E5FF]"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs font-medium text-[#FF4D6D]">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary-cyan inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" /> {isSubmitting ? 'Signing in...' : 'Log in'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#A8B5D1]">
          New to Krikbuzz Live?{' '}
          <Link to="/signup" className="font-bold text-[#00E5FF] hover:underline">
            Create a fan account
          </Link>
        </p>
      </Card>
    </div>
  );
};
