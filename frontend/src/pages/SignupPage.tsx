import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { signupSchema, type SignupInput } from '@krikbuzz/shared';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../services/api';
import { BrandMark } from '../components/common/BrandMark';
import { Card } from '../components/common/UI';

export const SignupPage: React.FC = () => {
  const { signup } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [showPw, setShowPw] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({ resolver: zodResolver(signupSchema) });

  const onSubmit = async (data: SignupInput) => {
    try {
      await signup(data.name, data.email, data.password);
      toast.push('Account created! Welcome to Krikbuzz Live.', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      toast.push(extractApiError(err, 'Could not create account'), 'error');
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="mb-6 flex justify-center">
        <BrandMark size={44} />
      </div>
      <Card className="p-6 sm:p-7">
        <h1 className="text-xl font-extrabold text-[#F1F5FF]">Create your fan account</h1>
        <p className="mt-1 text-sm text-[#A8B5D1]">
          Free forever — earn prediction points, unlock badges, and join live match chat.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="name" className="mb-1.5 block text-xs font-bold text-[#F1F5FF]">
              Full name
            </label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              {...register('name')}
              className="w-full rounded-xl border border-[#A8B5D1]/20 bg-[#111936] px-3.5 py-2.5 text-sm text-[#F1F5FF] placeholder:text-[#A8B5D1]/55 focus:border-[#00E5FF] focus:outline-none"
              placeholder="Aarav Sharma"
            />
            {errors.name && (
              <p className="mt-1 text-xs font-medium text-[#FF4D6D]">{errors.name.message}</p>
            )}
          </div>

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
              placeholder="fan@example.com"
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
                autoComplete="new-password"
                {...register('password')}
                className="w-full rounded-xl border border-[#A8B5D1]/20 bg-[#111936] px-3.5 py-2.5 pr-10 text-sm text-[#F1F5FF] placeholder:text-[#A8B5D1]/55 focus:border-[#00E5FF] focus:outline-none"
                placeholder="Min 8 chars, letters & numbers"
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
            <UserPlus className="h-4 w-4" /> {isSubmitting ? 'Creating account...' : 'Sign up'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#A8B5D1]">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-[#00E5FF] hover:underline">
            Log in
          </Link>
        </p>
      </Card>
    </div>
  );
};
