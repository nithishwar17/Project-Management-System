import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import AppShell from '../components/AppShell';
import { ArrowLeft, Check } from 'lucide-react';
import { toast } from 'react-hot-toast';

const projectSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Please select a valid hex color'),
  emoji: z.string().min(1, 'Please select an emoji')
});

type ProjectFields = z.infer<typeof projectSchema>;

const COLOR_PRESETS = [
  '#7C6FFF', // violet-indigo
  '#E74C3C', // red
  '#2ECC71', // green
  '#F39C12', // orange
  '#9B59B6', // purple
  '#3498DB', // blue
  '#1ABC9C', // turquoise
  '#F1C40F'  // yellow
];

const EMOJI_PRESETS = ['🚀', '📱', '💻', '💡', '🔥', '📈', '🛠️', '🎨', '🛡️', '📦', '🔑', '🎯'];

export const NewProject: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<ProjectFields>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      color: COLOR_PRESETS[0],
      emoji: EMOJI_PRESETS[0],
      description: ''
    }
  });

  const selectedColor = watch('color');
  const selectedEmoji = watch('emoji');

  const mutation = useMutation({
    mutationFn: async (data: ProjectFields) => {
      const res = await api.post('/projects', data);
      return res.data;
    },
    onSuccess: (newProject) => {
      toast.success('Workspace initialized successfully!');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      navigate(`/projects/${newProject.id}`);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Failed to create workspace.');
    }
  });

  const onSubmit = (data: ProjectFields) => {
    mutation.mutate(data);
  };

  return (
    <AppShell>
      <div className="max-w-xl mx-auto space-y-6">
        {/* Back navigation */}
        <Link
          to="/projects"
          className="inline-flex items-center gap-2 text-xs text-muted hover:text-primary font-mono tracking-wider"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>RETURN TO WORKSPACES</span>
        </Link>

        {/* Card Frame */}
        <div className="bg-card border border-border p-6 shadow-[8px_8px_0px_0px_rgba(124,111,255,0.15)] font-mono text-xs">
          <h2 className="font-heading font-bold text-base mb-6 text-primary tracking-wide border-b border-border pb-3 uppercase">
            Initialize New Project Workspace
          </h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Project Name */}
            <div>
              <label className="block text-[10px] text-muted font-bold tracking-widest uppercase mb-1.5">
                PROJECT NAME
              </label>
              <input
                type="text"
                placeholder="Acme Platform Services"
                className="w-full brutalist-input text-sm"
                {...register('name')}
              />
              {errors.name && (
                <span className="text-[10px] text-danger mt-1 block">{errors.name.message}</span>
              )}
            </div>

            {/* Description */}
            <div>
              <label className="block text-[10px] text-muted font-bold tracking-widest uppercase mb-1.5">
                DESCRIPTION (OPTIONAL)
              </label>
              <textarea
                placeholder="Brief summary describing the scope and intent of the workspace board..."
                className="w-full brutalist-input h-24 resize-none text-xs"
                {...register('description')}
              />
            </div>

            {/* Emoji Selector */}
            <div>
              <label className="block text-[10px] text-muted font-bold tracking-widest uppercase mb-2.5">
                WORKSPACE ICON (EMOJI)
              </label>
              <div className="flex flex-wrap gap-2.5">
                {EMOJI_PRESETS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setValue('emoji', emoji)}
                    className={`w-9 h-9 flex items-center justify-center text-lg border transition-all ${
                      selectedEmoji === emoji
                        ? 'border-accent bg-accent/10 shadow-[2px_2px_0px_0px_rgba(124,111,255,0.2)]'
                        : 'border-border bg-bg hover:bg-cardHover'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Selector */}
            <div>
              <label className="block text-[10px] text-muted font-bold tracking-widest uppercase mb-2.5">
                WORKSPACE ACCENT COLOR
              </label>
              <div className="flex flex-wrap gap-2.5">
                {COLOR_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setValue('color', color)}
                    className={`w-9 h-9 border flex items-center justify-center transition-all`}
                    style={{ 
                      borderColor: selectedColor === color ? '#7C6FFF' : '#2A2A2E',
                      backgroundColor: color 
                    }}
                  >
                    {selectedColor === color && (
                      <Check className="w-4 h-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Submit button */}
            <button
              type="submit"
              disabled={mutation.isPending}
              className="w-full brutalist-btn text-xs font-bold pt-2.5 pb-2.5 mt-4"
            >
              {mutation.isPending ? 'INITIALIZING WORKSPACE...' : 'PROVISION WORKSPACE'}
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
};
export default NewProject;
