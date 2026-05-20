import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { toast } from 'react-hot-toast';
import { Eye, EyeOff } from 'lucide-react';

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().min(6, 'Please confirm your password')
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"]
});

type RegisterFields = z.infer<typeof registerSchema>;

export const Register: React.FC = () => {
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const setAuth = useAuthStore((state) => state.setAuth);
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<RegisterFields>({
    resolver: zodResolver(registerSchema)
  });

  const onSubmit = async (data: RegisterFields) => {
    setError(null);
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/auth/register`,
        {
          name: data.name,
          email: data.email,
          password: data.password
        },
        { withCredentials: true }
      );
      
      const { user, accessToken } = response.data;
      setAuth(user, accessToken);
      toast.success('Account created successfully!');
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to register account.');
      toast.error(err.response?.data?.error || 'Registration failed.');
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
            Create Account
          </h2>

          {error && (
            <div className="mb-4 p-3 bg-danger/10 border border-danger/30 text-danger text-xs">
              {error.toUpperCase()}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-[10px] text-muted font-bold tracking-widest uppercase mb-1.5">
                FULL NAME
              </label>
              <input
                type="text"
                placeholder="Developer One"
                className="w-full brutalist-input"
                {...register('name')}
              />
              {errors.name && (
                <span className="text-[10px] text-danger mt-1 block">{errors.name.message}</span>
              )}
            </div>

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

            <div>
              <label className="block text-[10px] text-muted font-bold tracking-widest uppercase mb-1.5">
                CONFIRM PASSWORD
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                className="w-full brutalist-input"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <span className="text-[10px] text-danger mt-1 block">{errors.confirmPassword.message}</span>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full brutalist-btn mt-6"
            >
              {isSubmitting ? 'CREATING PROFILE...' : 'REGISTER & ACCESS'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-muted mt-6 font-mono">
          Already have an account?{' '}
          <Link to="/login" className="text-accent font-bold hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
};
export default Register;
