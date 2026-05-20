import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { toast } from 'react-hot-toast';
import { Eye, EyeOff } from 'lucide-react';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters')
});

type LoginFields = z.infer<typeof loginSchema>;

export const Login: React.FC = () => {
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const setAuth = useAuthStore((state) => state.setAuth);
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<LoginFields>({
    resolver: zodResolver(loginSchema)
  });

  const onSubmit = async (data: LoginFields) => {
    setError(null);
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/auth/login`,
        data,
        { withCredentials: true }
      );
      
      const { user, accessToken } = response.data;
      setAuth(user, accessToken);
      toast.success('Successfully logged in!');
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to authenticate. Try again.');
      toast.error(err.response?.data?.error || 'Authentication failed.');
    }
  };

  return (
    <div className="min-h-screen bg-bg flex flex-col justify-center items-center px-4 font-mono select-none">
      <div className="w-full max-w-sm">
        {/* Logo header */}
        <div className="text-center mb-8">
          <div className="inline-flex w-12 h-12 bg-accent items-center justify-center font-heading font-extrabold text-white text-2xl mb-3 shadow-[3px_3px_0px_0px_rgba(255,255,255,0.15)]">
            S
          </div>
          <h1 className="text-2xl font-heading font-extrabold text-primary tracking-wide">SYNTRA</h1>
          <p className="text-xs text-muted/70 tracking-widest mt-1">COLLABORATIVE UTILITY FOR BUILDERS</p>
        </div>

        {/* Card box */}
        <div className="bg-card border border-border p-6 shadow-[8px_8px_0px_0px_rgba(124,111,255,0.15)]">
          <h2 className="font-heading font-bold text-base mb-6 text-primary tracking-wide border-b border-border pb-3 uppercase">
            Sign In
          </h2>

          {error && (
            <div className="mb-4 p-3 bg-danger/10 border border-danger/30 text-danger text-xs">
              {error.toUpperCase()}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-[10px] text-muted font-bold tracking-widest uppercase mb-1.5">
                EMAIL ADDRESS
              </label>
              <input
                type="email"
                placeholder="developer@acme.com"
                className="w-full brutalist-input"
                {...register('email')}
              />
              {errors.email && (
                <span className="text-[10px] text-danger mt-1 block">{errors.email.message}</span>
              )}
            </div>

            <div>
              <label className="block text-[10px] text-muted font-bold tracking-widest uppercase mb-1.5">
                PASSWORD
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="w-full brutalist-input pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-muted hover:text-primary"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <span className="text-[10px] text-danger mt-1 block">{errors.password.message}</span>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full brutalist-btn mt-6"
            >
              {isSubmitting ? 'AUTHENTICATING...' : 'ACCESS WORKSPACE'}
            </button>
          </form>

          {/* Seed accounts notice */}
          <div className="mt-6 border-t border-border pt-4 text-[10px] text-muted/60 text-center leading-relaxed">
            <span className="font-bold text-accent">DEMO ACCOUNTS:</span> alice@demo.com, bob@demo.com, carol@demo.com. 
            Password: <span className="font-bold">demo1234</span>
          </div>
        </div>

        <p className="text-center text-xs text-muted mt-6 font-mono">
          Don't have an account?{' '}
          <Link to="/register" className="text-accent font-bold hover:underline">
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
};
export default Login;
