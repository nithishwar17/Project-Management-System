import React, { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  DndContext, 
  DragOverlay,
  useSensor,
  useSensors,
  PointerSensor
} from '@dnd-kit/core';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import { 
  SortableContext, 
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  Plus, 
  Trash2, 
  X, 
  Calendar, 
  CheckSquare, 
  MessageSquare, 
  UserPlus, 
  Tag, 
  Loader,
  ChevronRight,
  Smile,
  Edit2,
  FolderOpen
} from 'lucide-react';
import api from '../services/api';
import AppShell from '../components/AppShell';
import PriorityBadge from '../components/PriorityBadge';
import AvatarStack from '../components/AvatarStack';
import PresenceBar from '../components/PresenceBar';
import { useSocket } from '../context/SocketContext';
import { useAuthStore } from '../store/authStore';
import { toast } from 'react-hot-toast';

// Types
interface User {
  id: string;
  name: string;
  avatarUrl: string | null;
}

interface Member {
  userId: string;
  role: string;
  user: User;
}

interface Label {
  id: string;
  name: string;
  color: string;
}

interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

interface Comment {
  id: string;
  body: string;
  createdAt: string;
  reactions: Record<string, string[]>; // emoji -> userId[]
  author: User;
}

interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  dueDate: string | null;
  order: number;
  columnId: string;
  assignees: { user: User }[];
  subtasks: Subtask[];
  comments: Comment[];
  labels: Label[];
}

interface Column {
  id: string;
  name: string;
  order: number;
  tasks: Task[];
}

interface ProjectDetails {
  id: string;
  name: string;
  description: string | null;
  color: string;
  emoji: string;
  members: Member[];
  columns: Column[];
}

// ----------------------------------------------------
// Sortable Task Card Component
// ----------------------------------------------------
const SortableTaskCard: React.FC<{ task: Task; onClick: () => void }> = ({ task, onClick }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1
  };

  const doneSubtasks = task.subtasks?.filter((s) => s.done).length || 0;
  const totalSubtasks = task.subtasks?.length || 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className="p-3 bg-bg border border-border hover:border-accent shadow-sm hover:shadow-[3px_3px_0px_0px_rgba(124,111,255,0.15)] group transition-all duration-200 cursor-grab active:cursor-grabbing font-mono text-xs select-none space-y-3"
    >
      <div className="flex justify-between items-start gap-2">
        <h4 className="font-bold text-primary group-hover:text-accent transition-colors break-words leading-tight flex-1">
          {task.title}
        </h4>
        <PriorityBadge priority={task.priority} />
      </div>

      {task.description && (
        <p className="text-[10px] text-muted line-clamp-2 leading-relaxed">
          {task.description.replace(/[#*`_~]/g, '')}
        </p>
      )}

      {/* Labels */}
      {task.labels && task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {task.labels.map((l) => (
            <span
              key={l.id}
              className="text-[8px] font-bold px-1.5 py-0.5 border"
              style={{ borderColor: `${l.color}40`, backgroundColor: `${l.color}15`, color: l.color }}
            >
              {l.name.toUpperCase()}
            </span>
          ))}
        </div>
      )}

      {/* Card Footer info */}
      <div className="flex items-center justify-between border-t border-border/40 pt-2.5 text-[9px] text-muted">
        <div className="flex items-center gap-2">
          {task.dueDate && (
            <div className="flex items-center gap-0.5">
              <Calendar className="w-3 h-3 text-muted/60" />
              <span>{new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            </div>
          )}

          {totalSubtasks > 0 && (
            <div className="flex items-center gap-0.5">
              <CheckSquare className="w-3 h-3 text-muted/60" />
              <span>{doneSubtasks}/{totalSubtasks}</span>
            </div>
          )}

          {task.comments && task.comments.length > 0 && (
            <div className="flex items-center gap-0.5">
              <MessageSquare className="w-3 h-3 text-muted/60" />
              <span>{task.comments.length}</span>
            </div>
          )}
        </div>

        <AvatarStack members={task.assignees.map((a) => a.user)} max={2} />
      </div>
    </div>
  );
};

const formatRelativeTime = (dateStr: string) => {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'JUST NOW';
  if (diffMins < 60) return `${diffMins}M AGO`;
  if (diffHours < 24) return `${diffHours}H AGO`;
  if (diffDays === 1) return 'YESTERDAY';
  return `${diffDays}D AGO`;
};

// ----------------------------------------------------
// Project Board Page
// ----------------------------------------------------
export const ProjectBoard: React.FC = () => {
  const { id: projectId } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTaskId = searchParams.get('task');
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const currentUser = useAuthStore((state) => state.user);
  const { joinProject, leaveProject, sendCursorMove, remoteCursors } = useSocket();

  // Component state
  const [newColName, setNewColName] = useState('');
  const [addingCol, setAddingCol] = useState(false);
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editingColName, setEditingColName] = useState('');
  const [inlineTaskInput, setInlineTaskInput] = useState<Record<string, string>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Join/leave rooms
  useEffect(() => {
    if (projectId) {
      joinProject(projectId);
      return () => {
        leaveProject(projectId);
      };
    }
  }, [projectId]);

  // Track cursor movement on workspace
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!projectId || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    // Normalize coordinates relative to the board scroll viewport
    const x = e.clientX - rect.left + containerRef.current.scrollLeft;
    const y = e.clientY - rect.top + containerRef.current.scrollTop;
    sendCursorMove(projectId, { x, y });
  };

  // Fetch Board details
  const { data: project, isLoading } = useQuery<ProjectDetails>({
    queryKey: ['project', projectId],
    queryFn: async () => {
      const res = await api.get(`/projects/${projectId}`);
      return res.data;
    },
    enabled: !!projectId
  });

  // Mutate Column Reorder (REST api helper)
  const moveTaskMutation = useMutation({
    mutationFn: async ({ taskId, toColumnId, order }: { taskId: string; toColumnId: string; order: number }) => {
      await api.patch(`/tasks/${taskId}/move`, { toColumnId, order });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // Create column
  const createColMutation = useMutation({
    mutationFn: async (name: string) => {
      await api.post(`/projects/${projectId}/columns`, { name });
    },
    onSuccess: () => {
      toast.success('Column added');
      setNewColName('');
      setAddingCol(false);
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // Delete Column
  const deleteColMutation = useMutation({
    mutationFn: async (columnId: string) => {
      await api.delete(`/columns/${columnId}`);
    },
    onSuccess: () => {
      toast.success('Column deleted');
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // Rename Column
  const renameColMutation = useMutation({
    mutationFn: async ({ columnId, name }: { columnId: string; name: string }) => {
      await api.patch(`/columns/${columnId}`, { name });
    },
    onSuccess: () => {
      setEditingColId(null);
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // Create Task (inline)
  const createTaskMutation = useMutation({
    mutationFn: async ({ columnId, title }: { columnId: string; title: string }) => {
      await api.post(`/columns/${columnId}/tasks`, { title, priority: 'medium' });
    },
    onSuccess: (_, variables) => {
      setInlineTaskInput((prev) => ({ ...prev, [variables.columnId]: '' }));
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // dnd-kit sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8
      }
    })
  );

  const handleDragStart = (e: DragStartEvent) => {
    setDraggingId(e.active.id as string);
  };

  const handleDragEnd = (e: DragEndEvent) => {
    setDraggingId(null);
    const { active, over } = e;
    if (!over || !project) return;

    const taskId = active.id as string;
    const overId = over.id as string;

    // Find active task details
    let activeTask: Task | null = null;
    let fromColumnId = '';
    for (const col of project.columns) {
      const found = col.tasks.find((t) => t.id === taskId);
      if (found) {
        activeTask = found;
        fromColumnId = col.id;
        break;
      }
    }

    if (!activeTask) return;

    // Check if dropping over a column container directly
    let toColumnId = overId;
    let targetIndex = 0;

    const droppedOverColumn = project.columns.find((c) => c.id === overId);

    if (droppedOverColumn) {
      toColumnId = droppedOverColumn.id;
      targetIndex = droppedOverColumn.tasks.length;
    } else {
      // Find the target column containing the over task
      let targetTask: Task | null = null;
      for (const col of project.columns) {
        const found = col.tasks.find((t) => t.id === overId);
        if (found) {
          targetTask = found;
          toColumnId = col.id;
          break;
        }
      }
      if (targetTask) {
        const targetCol = project.columns.find((c) => c.id === toColumnId);
        targetIndex = targetCol?.tasks.findIndex((t) => t.id === overId) || 0;
      }
    }

    // Call reorder mutation
    moveTaskMutation.mutate({
      taskId,
      toColumnId,
      order: targetIndex
    });
  };

  if (isLoading) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center h-[60vh] font-mono text-accent">
          <Loader className="w-8 h-8 animate-spin mb-3" />
          <span>PROVISIONING BOARD STATE...</span>
        </div>
      </AppShell>
    );
  }

  if (!project) {
    return (
      <AppShell>
        <div className="text-center p-12 font-mono text-muted">
          WORKSPACE BOARD NOT FOUND.
        </div>
      </AppShell>
    );
  }

  // Get active dragging task element
  let activeDraggingTask: Task | null = null;
  if (draggingId) {
    for (const col of project.columns) {
      const found = col.tasks.find((t) => t.id === draggingId);
      if (found) {
        activeDraggingTask = found;
        break;
      }
    }
  }

  return (
    <AppShell title={project.name} projectEmoji={project.emoji} projectColor={project.color}>
      {/* Scrollable Container with MouseMove triggers */}
      <div 
        ref={containerRef}
        onMouseMove={handleMouseMove}
        className="h-[calc(100vh-10rem)] overflow-x-auto overflow-y-hidden pb-6 relative select-none flex items-start gap-4 pr-12"
      >
        {/* Remote Cursors Overlay */}
        {Object.values(remoteCursors).map((cur) => {
          if (cur.userId === currentUser?.id) return null;
          return (
            <div
              key={cur.userId}
              className="absolute pointer-events-none z-50 transition-all duration-100 ease-out flex items-center gap-1.5"
              style={{ left: cur.position.x, top: cur.position.y }}
            >
              {/* Cursor arrow SVG */}
              <svg
                className="w-4 h-4 text-accent fill-current drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
                viewBox="0 0 24 24"
              >
                <path d="M4 4l7.07 19 2.51-7.39 7.39-2.51z" />
              </svg>
              <span className="bg-accent text-white text-[8px] font-mono font-bold px-1 py-0.5 border border-white/20 uppercase tracking-widest whitespace-nowrap shadow-md">
                {cur.userName.split(' ')[0]}
              </span>
            </div>
          );
        })}

        <DndContext 
          sensors={sensors} 
          onDragStart={handleDragStart} 
          onDragEnd={handleDragEnd}
        >
          {/* Columns */}
          {project.columns.map((col) => (
            <div
              key={col.id}
              className="w-72 shrink-0 bg-card border border-border flex flex-col max-h-full font-mono text-xs"
            >
              {/* Column Header */}
              <div className="p-3 border-b border-border flex items-center justify-between bg-bg/50">
                {editingColId === col.id ? (
                  <input
                    type="text"
                    value={editingColName}
                    onChange={(e) => setEditingColName(e.target.value)}
                    onBlur={() => renameColMutation.mutate({ columnId: col.id, name: editingColName })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') renameColMutation.mutate({ columnId: col.id, name: editingColName });
                    }}
                    className="bg-bg border border-accent text-primary px-1.5 py-0.5 outline-none font-bold font-mono"
                    autoFocus
                  />
                ) : (
                  <div className="flex items-center gap-2 truncate">
                    <span 
                      onClick={() => {
                        setEditingColId(col.id);
                        setEditingColName(col.name);
                      }}
                      className="font-bold text-primary hover:text-accent cursor-pointer truncate"
                      title="Click to rename"
                    >
                      {col.name.toUpperCase()}
                    </span>
                    <span className="bg-bg border border-border text-[9px] px-1 text-muted">
                      {col.tasks.length}
                    </span>
                  </div>
                )}

                <button
                  onClick={() => {
                    if (confirm(`Delete column "${col.name}" and all its tasks?`)) {
                      deleteColMutation.mutate(col.id);
                    }
                  }}
                  className="text-muted hover:text-danger p-1 transition-colors"
                  title="Delete Column"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Tasks List */}
              <div className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-[150px]">
                <SortableContext 
                  items={col.tasks.map((t) => t.id)} 
                  strategy={verticalListSortingStrategy}
                >
                  {col.tasks.map((task) => (
                    <SortableTaskCard
                      key={task.id}
                      task={task}
                      onClick={() => setSearchParams({ task: task.id })}
                    />
                  ))}
                </SortableContext>
              </div>

              {/* Add Task footer input */}
              <div className="p-2 border-t border-border bg-bg/20">
                {inlineTaskInput[col.id] !== undefined ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="Write task title..."
                      value={inlineTaskInput[col.id]}
                      onChange={(e) =>
                        setInlineTaskInput((prev) => ({ ...prev, [col.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && inlineTaskInput[col.id].trim()) {
                          createTaskMutation.mutate({ columnId: col.id, title: inlineTaskInput[col.id] });
                        }
                      }}
                      className="w-full brutalist-input text-[11px] py-1.5"
                      autoFocus
                    />
                    <div className="flex justify-end gap-1.5 text-[10px]">
                      <button
                        onClick={() => setInlineTaskInput((prev) => {
                          const copy = { ...prev };
                          delete copy[col.id];
                          return copy;
                        })}
                        className="text-muted hover:text-primary px-1.5 py-0.5 border border-transparent hover:border-border"
                      >
                        CANCEL
                      </button>
                      <button
                        onClick={() => {
                          if (inlineTaskInput[col.id].trim()) {
                            createTaskMutation.mutate({ columnId: col.id, title: inlineTaskInput[col.id] });
                          }
                        }}
                        className="bg-accent text-white px-2 py-0.5 font-bold"
                      >
                        CREATE
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setInlineTaskInput((prev) => ({ ...prev, [col.id]: '' }))}
                    className="w-full py-1.5 border border-dashed border-border/80 text-muted hover:text-primary hover:border-accent hover:bg-card/40 flex items-center justify-center gap-1.5 font-bold text-[10px] tracking-wider transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ADD TICKET</span>
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Sortable drag visual overlay */}
          <DragOverlay>
            {activeDraggingTask && (
              <div className="p-3 bg-bg border border-accent shadow-lg opacity-90 font-mono text-xs select-none space-y-2 max-w-[280px]">
                <div className="flex justify-between items-start gap-2">
                  <h4 className="font-bold text-accent break-words leading-tight">{activeDraggingTask.title}</h4>
                  <PriorityBadge priority={activeDraggingTask.priority} />
                </div>
              </div>
            )}
          </DragOverlay>
        </DndContext>

        {/* Add Column Button */}
        <div className="w-72 shrink-0">
          {addingCol ? (
            <div className="bg-card border border-border p-3 space-y-3 font-mono text-xs">
              <input
                type="text"
                placeholder="Column name (e.g. Backlog)"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newColName.trim()) {
                    createColMutation.mutate(newColName);
                  }
                }}
                className="w-full brutalist-input"
                autoFocus
              />
              <div className="flex justify-end gap-1.5 text-[10px]">
                <button
                  onClick={() => setAddingCol(false)}
                  className="text-muted hover:text-primary px-2 py-0.5 border border-transparent hover:border-border"
                >
                  CANCEL
                </button>
                <button
                  onClick={() => {
                    if (newColName.trim()) {
                      createColMutation.mutate(newColName);
                    }
                  }}
                  className="bg-accent text-white px-3 py-0.5 font-bold"
                >
                  INITIALIZE
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setAddingCol(true)}
              className="w-full p-4 border border-dashed border-border/80 hover:border-accent bg-card/25 hover:bg-card/65 text-muted hover:text-accent font-mono text-xs flex items-center justify-center gap-2 font-bold tracking-widest transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>PROVISION COLUMN</span>
            </button>
          )}
        </div>
      </div>

      {/* Online indicator Footer */}
      <PresenceBar members={project.members.map((m) => ({ userId: m.userId, name: m.user.name, avatarUrl: m.user.avatarUrl || undefined }))} />

      {/* Task Details Modal (Overlay Portal) */}
      {activeTaskId && (
        <TaskDetailsModal
          taskId={activeTaskId}
          projectMembers={project.members}
          onClose={() => setSearchParams({})}
          projectId={projectId || ''}
        />
      )}
    </AppShell>
  );
};

// ----------------------------------------------------
// Task Details Modal Component (Floating Modal Overlay)
// ----------------------------------------------------
interface TaskDetailsModalProps {
  taskId: string;
  projectId: string;
  projectMembers: Member[];
  onClose: () => void;
}

const TaskDetailsModal: React.FC<TaskDetailsModalProps> = ({ 
  taskId, 
  projectId, 
  projectMembers, 
  onClose 
}) => {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore(state => state.user);

  // States
  const [commentText, setCommentText] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [editingDescText, setEditingDescText] = useState('');

  // Fetch Task Full details
  const { data: task, isLoading } = useQuery<Task>({
    queryKey: ['task', taskId],
    queryFn: async () => {
      const res = await api.get(`/tasks/${taskId}`);
      return res.data;
    }
  });

  // Mutate update details
  const updateTaskMutation = useMutation({
    mutationFn: async (payload: Partial<Task>) => {
      await api.patch(`/tasks/${taskId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // Add subtask
  const addSubtaskMutation = useMutation({
    mutationFn: async (title: string) => {
      await api.post(`/tasks/${taskId}/subtasks`, { title });
    },
    onSuccess: () => {
      setNewSubtaskTitle('');
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // Toggle subtask
  const toggleSubtaskMutation = useMutation({
    mutationFn: async ({ subtaskId, done }: { subtaskId: string; done: boolean }) => {
      await api.patch(`/tasks/${taskId}/subtasks/${subtaskId}`, { done });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // Delete subtask
  const deleteSubtaskMutation = useMutation({
    mutationFn: async (subtaskId: string) => {
      await api.delete(`/tasks/${taskId}/subtasks/${subtaskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // Add Comment
  const addCommentMutation = useMutation({
    mutationFn: async (body: string) => {
      await api.post(`/tasks/${taskId}/comments`, { body });
    },
    onSuccess: () => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    }
  });

  // Delete Comment
  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId: string) => {
      await api.delete(`/comments/${commentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    }
  });

  // Toggle Comment reaction
  const reactionMutation = useMutation({
    mutationFn: async ({ commentId, emoji }: { commentId: string; emoji: string }) => {
      await api.post(`/comments/${commentId}/reactions`, { emoji });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    }
  });

  // Assign user to task
  const assignMutation = useMutation({
    mutationFn: async (userId: string) => {
      await api.post(`/tasks/${taskId}/assignees`, { userId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // Unassign user
  const unassignMutation = useMutation({
    mutationFn: async (userId: string) => {
      await api.delete(`/tasks/${taskId}/assignees/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    }
  });

  // Esc key listener to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center font-mono text-accent">
        <div className="bg-card border border-border p-8 flex flex-col items-center gap-3">
          <Loader className="w-6 h-6 animate-spin text-accent" />
          <span>RETRIEVING TICKET METADATA...</span>
        </div>
      </div>
    );
  }

  if (!task) return null;

  const assignedUserIds = task.assignees.map((a) => a.user.id);
  const unassignedMembers = projectMembers.filter((m) => !assignedUserIds.includes(m.userId));

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-card border border-border w-full max-w-4xl shadow-xl flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-border font-mono text-xs max-h-[90vh]">
        {/* Main Details area (Left Column) */}
        <div className="flex-1 p-6 overflow-y-auto max-h-[85vh] space-y-6">
          
          {/* Header row */}
          <div className="flex justify-between items-start gap-4">
            <div className="flex-1">
              <input
                type="text"
                defaultValue={task.title}
                onBlur={(e) => {
                  if (e.target.value.trim() && e.target.value !== task.title) {
                    updateTaskMutation.mutate({ title: e.target.value.trim() });
                  }
                }}
                className="text-lg font-heading font-extrabold text-primary bg-transparent border border-transparent hover:border-border/60 focus:border-accent p-1 outline-none w-full font-sans tracking-wide"
              />
            </div>
            <button
              onClick={onClose}
              className="p-1 border border-border hover:bg-cardHover text-muted hover:text-primary transition-all shrink-0"
              title="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <h3 className="text-[10px] text-muted font-bold tracking-widest uppercase">DESCRIPTION</h3>
            {isEditingDesc ? (
              <div className="space-y-2">
                <textarea
                  className="w-full brutalist-input h-28 resize-none text-xs"
                  defaultValue={task.description || ''}
                  onChange={(e) => setEditingDescText(e.target.value)}
                  placeholder="Supports markdown text structure..."
                />
                <div className="flex justify-end gap-1.5 text-[10px]">
                  <button
                    onClick={() => setIsEditingDesc(false)}
                    className="text-muted hover:text-primary px-2 py-0.5 border border-border"
                  >
                    CANCEL
                  </button>
                  <button
                    onClick={() => {
                      updateTaskMutation.mutate({ description: editingDescText });
                      setIsEditingDesc(false);
                    }}
                    className="bg-accent text-white px-3 py-0.5 font-bold"
                  >
                    SAVE
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => {
                  setEditingDescText(task.description || '');
                  setIsEditingDesc(true);
                }}
                className="p-3 bg-bg border border-border hover:border-border/80 cursor-pointer min-h-[70px] leading-relaxed text-primary/80 break-words"
              >
                {task.description ? (
                  <p className="whitespace-pre-wrap">{task.description}</p>
                ) : (
                  <span className="text-muted/50 italic">No description provided. Click here to add descriptions...</span>
                )}
              </div>
            )}
          </div>

          {/* Checklist Checklist Subtasks */}
          <div className="space-y-3">
            <h3 className="text-[10px] text-muted font-bold tracking-widest uppercase">
              CHECKLIST SUBTASKS
            </h3>
            
            <div className="space-y-1.5">
              {task.subtasks?.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-3 p-2 bg-bg/50 border border-border/80 hover:border-border"
                >
                  <label className="flex items-center gap-2.5 cursor-pointer select-none min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={sub.done}
                      onChange={(e) =>
                        toggleSubtaskMutation.mutate({ subtaskId: sub.id, done: e.target.checked })
                      }
                      className="w-3.5 h-3.5 border-border bg-transparent accent-accent cursor-pointer"
                    />
                    <span className={`truncate ${sub.done ? 'line-through text-muted' : 'text-primary'}`}>
                      {sub.title}
                    </span>
                  </label>

                  <button
                    onClick={() => deleteSubtaskMutation.mutate(sub.id)}
                    className="text-muted hover:text-danger p-0.5"
                    title="Remove subtask"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add checklist item */}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add checklist subitem..."
                className="flex-1 brutalist-input py-1 px-2.5 text-[11px]"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newSubtaskTitle.trim()) {
                    addSubtaskMutation.mutate(newSubtaskTitle);
                  }
                }}
              />
              <button
                onClick={() => {
                  if (newSubtaskTitle.trim()) addSubtaskMutation.mutate(newSubtaskTitle);
                }}
                className="bg-accent hover:bg-accent/90 text-white px-3 text-[11px] font-bold"
              >
                ADD
              </button>
            </div>
          </div>

          {/* Comments section */}
          <div className="space-y-4">
            <h3 className="text-[10px] text-muted font-bold tracking-widest uppercase">
              DISCUSSION THREAD
            </h3>

            {/* Add comment box */}
            <div className="space-y-2">
              <textarea
                className="w-full brutalist-input h-20 resize-none text-[11px]"
                placeholder="Write a message, supports comments..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    if (commentText.trim()) addCommentMutation.mutate(commentText);
                  }}
                  className="brutalist-btn text-[10px] font-bold py-1 px-3"
                >
                  COMMENT
                </button>
              </div>
            </div>

            {/* Comments feed */}
            <div className="space-y-3">
              {task.comments?.length === 0 ? (
                <p className="text-[10px] text-muted/60 italic text-center py-2">No comments posted yet.</p>
              ) : (
                task.comments?.map((c) => (
                  <div key={c.id} className="p-3 bg-bg border border-border space-y-2 leading-relaxed">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <img
                          className="w-5 h-5 border border-border"
                          src={c.author.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(c.author.name)}&background=7C6FFF&color=fff`}
                          alt={c.author.name}
                        />
                        <span className="font-bold text-primary">{c.author.name}</span>
                        <span className="text-[8px] text-muted/50">
                          {formatRelativeTime(c.createdAt)}
                        </span>
                      </div>
                      
                      {c.author.id === currentUser?.id && (
                        <button
                          onClick={() => deleteCommentMutation.mutate(c.id)}
                          className="text-muted hover:text-danger text-[9px] hover:underline"
                        >
                          DELETE
                        </button>
                      )}
                    </div>
                    
                    <p className="text-primary/95 break-words">{c.body}</p>

                    {/* Reactions block */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-border/20">
                      {['👍', '🔥', '🎉', '✅'].map((emoji) => {
                        const usersReacted = c.reactions[emoji] || [];
                        const hasReacted = usersReacted.includes(currentUser?.id || '');
                        
                        return (
                          <button
                            key={emoji}
                            onClick={() => reactionMutation.mutate({ commentId: c.id, emoji })}
                            className={`px-1.5 py-0.5 border text-[9px] flex items-center gap-1 font-bold transition-all ${
                              hasReacted
                                ? 'border-accent bg-accent/10 text-accent'
                                : 'border-border/80 bg-bg text-muted hover:text-primary hover:border-border'
                            }`}
                          >
                            <span>{emoji}</span>
                            {usersReacted.length > 0 && <span>{usersReacted.length}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Sidebar Info area (Right Column) */}
        <div className="w-full md:w-64 p-6 bg-card/60 flex flex-col justify-between max-h-[85vh] overflow-y-auto space-y-6">
          <div className="space-y-5">
            {/* Priority Select */}
            <div>
              <label className="block text-[9px] text-muted font-bold tracking-widest uppercase mb-1.5">
                PRIORITY
              </label>
              <select
                value={task.priority}
                onChange={(e) => updateTaskMutation.mutate({ priority: e.target.value })}
                className="w-full brutalist-input py-1.5 text-xs text-primary"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>

            {/* Target Due Date */}
            <div>
              <label className="block text-[9px] text-muted font-bold tracking-widest uppercase mb-1.5">
                DUE DATE
              </label>
              <input
                type="date"
                defaultValue={task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : ''}
                onChange={(e) => {
                  const val = e.target.value ? new Date(e.target.value).toISOString() : null;
                  updateTaskMutation.mutate({ dueDate: val });
                }}
                className="w-full brutalist-input py-1 px-2 text-xs text-primary"
              />
            </div>

            {/* Assigned Users list */}
            <div>
              <label className="block text-[9px] text-muted font-bold tracking-widest uppercase mb-2 flex items-center justify-between">
                <span>ASSIGNED USERS</span>
                <span className="text-[8px] bg-bg border border-border px-1.5 text-muted/80">
                  {task.assignees.length}
                </span>
              </label>

              <div className="space-y-1.5 mb-2.5">
                {task.assignees.map((as) => (
                  <div
                    key={as.user.id}
                    className="flex items-center justify-between p-1.5 bg-bg border border-border text-[10px]"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <img
                        className="w-4.5 h-4.5 border border-border"
                        src={as.user.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(as.user.name)}&background=7C6FFF&color=fff`}
                        alt={as.user.name}
                      />
                      <span className="truncate">{as.user.name}</span>
                    </div>
                    <button
                      onClick={() => unassignMutation.mutate(as.user.id)}
                      className="text-muted hover:text-danger text-[9px] font-bold"
                    >
                      REMOVE
                    </button>
                  </div>
                ))}
              </div>

              {/* Assign user selector dropdown */}
              {unassignedMembers.length > 0 && (
                <div className="relative group">
                  <button className="w-full py-1.5 border border-dashed border-border hover:border-accent text-muted hover:text-accent font-bold text-[10px] tracking-wider transition-all flex items-center justify-center gap-1">
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>ASSIGN MEMBER</span>
                  </button>
                  <div className="hidden group-hover:block absolute left-0 right-0 mt-1 bg-card border border-border p-1 z-35 shadow-lg divide-y divide-border/60 max-h-40 overflow-y-auto">
                    {unassignedMembers.map((m) => (
                      <button
                        key={m.userId}
                        onClick={() => assignMutation.mutate(m.userId)}
                        className="w-full text-left p-1.5 hover:bg-bg text-primary text-[10px] truncate"
                      >
                        {m.user.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Labels Manager */}
            <div>
              <label className="block text-[9px] text-muted font-bold tracking-widest uppercase mb-2 flex items-center justify-between">
                <span>LABELS</span>
              </label>

              {/* Active Labels */}
              <div className="flex flex-wrap gap-1.5">
                {task.labels?.map((l) => (
                  <span
                    key={l.id}
                    className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 border"
                    style={{ borderColor: `${l.color}40`, backgroundColor: `${l.color}15`, color: l.color }}
                  >
                    <span>{l.name.toUpperCase()}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Delete entire task */}
          <div className="border-t border-border pt-4">
            <button
              onClick={() => {
                if (confirm('Permanently delete this task and all its data? This cannot be undone.')) {
                  api.delete(`/tasks/${taskId}`).then(() => {
                    toast.success('Task deleted');
                    queryClient.invalidateQueries({ queryKey: ['project', projectId] });
                    onClose();
                  });
                }
              }}
              className="w-full py-1.5 border border-danger/40 hover:border-danger bg-danger/5 hover:bg-danger/10 text-danger text-[10px] font-bold tracking-widest transition-all flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>DELETE TICKET</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
export default ProjectBoard;
