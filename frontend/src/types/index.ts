export type Role = 'ADMIN' | 'TECHNICIAN' | 'CLIENT';
export type JobStatus = 'PENDING' | 'ASSIGNED' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
export type Priority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  phone?: string;
  isActive: boolean;
  createdAt: string;
}

export interface JobNote {
  id: string;
  content: string;
  isInternal: boolean;
  createdAt: string;
  author: { id: string; name: string; role: Role };
}

export interface Job {
  id: string;
  title: string;
  description: string;
  status: JobStatus;
  priority: Priority;
  scheduledAt?: string;
  completedAt?: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
  client: { id: string; name: string; email: string; phone?: string };
  technician?: { id: string; name: string; email: string; phone?: string } | null;
  createdBy: { id: string; name: string; role: Role };
  notes?: JobNote[];
  _count?: { notes: number };
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  job?: { id: string; title: string } | null;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export const STATUS_CONFIG: Record<JobStatus, { label: string; color: string; bg: string; dot: string }> = {
  PENDING:     { label: 'Pending',     color: 'text-amber-700',  bg: 'bg-amber-50 border-amber-200',   dot: 'bg-amber-500' },
  ASSIGNED:    { label: 'Assigned',    color: 'text-blue-700',   bg: 'bg-blue-50 border-blue-200',     dot: 'bg-blue-500' },
  IN_PROGRESS: { label: 'In Progress', color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200', dot: 'bg-indigo-500' },
  ON_HOLD:     { label: 'On Hold',     color: 'text-orange-700', bg: 'bg-orange-50 border-orange-200', dot: 'bg-orange-500' },
  COMPLETED:   { label: 'Completed',   color: 'text-green-700',  bg: 'bg-green-50 border-green-200',   dot: 'bg-green-500' },
  CANCELLED:   { label: 'Cancelled',   color: 'text-slate-600',  bg: 'bg-slate-50 border-slate-200',   dot: 'bg-slate-400' },
};

export const PRIORITY_CONFIG: Record<Priority, { label: string; color: string; bg: string }> = {
  LOW:    { label: 'Low',    color: 'text-slate-600', bg: 'bg-slate-100' },
  NORMAL: { label: 'Normal', color: 'text-blue-700',  bg: 'bg-blue-50' },
  HIGH:   { label: 'High',   color: 'text-orange-700', bg: 'bg-orange-50' },
  URGENT: { label: 'Urgent', color: 'text-red-700',   bg: 'bg-red-50' },
};
