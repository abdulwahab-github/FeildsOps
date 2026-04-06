import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Users, AlertCircle, CheckCircle2, Clock, TrendingUp, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { dashboardApi } from '../services/api';
import { StatusBadge } from '../components/ui/StatusBadge';
import { PriorityBadge } from '../components/ui/PriorityBadge';
import { PageLoader } from '../components/ui/Spinner';
import { Job, JobStatus, Priority } from '../types';
import { formatDistanceToNow } from 'date-fns';

const StatCard: React.FC<{
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  onClick?: () => void;
}> = ({ label, value, icon, color, onClick }) => (
  <div
    onClick={onClick}
    className={`card p-5 flex items-center gap-4 ${onClick ? 'cursor-pointer hover:shadow-card-hover transition-shadow' : ''}`}
  >
    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
      {icon}
    </div>
    <div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      <p className="text-sm text-slate-500">{label}</p>
    </div>
  </div>
);

export const DashboardPage: React.FC = () => {
  const { isAdmin, isTechnician, user } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', user?.role],
    queryFn: () => isAdmin ? dashboardApi.admin() : dashboardApi.technician(),
  });

  if (isLoading) return <PageLoader />;

  const d = data?.data?.data;

  if (!d) return null;

  // Client dashboard (simple)
  if (!isAdmin && !isTechnician) {
    return (
      <div>
        <div className="mb-8">
          <h1 className="page-title">Welcome back, {user?.name.split(' ')[0]} 👋</h1>
          <p className="text-slate-500 mt-1">View and track your service requests below.</p>
        </div>
        <div className="card p-8 text-center">
          <Briefcase className="w-12 h-12 text-brand-400 mx-auto mb-3" />
          <p className="text-lg font-semibold text-slate-700">Your Jobs</p>
          <p className="text-slate-500 text-sm mb-4">View all your current and past service requests</p>
          <button onClick={() => navigate('/jobs')} className="btn-primary">
            View My Jobs <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Admin Dashboard
  if (isAdmin) {
    const { summary, jobsByStatus, recentJobs, topTechnicians } = d;
    return (
      <div className="animate-fade-in">
        <div className="mb-8">
          <h1 className="page-title">Dashboard</h1>
          <p className="text-slate-500 mt-1">Platform overview and key metrics</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Total Jobs" value={summary.totalJobs} icon={<Briefcase className="w-5 h-5 text-brand-600" />} color="bg-brand-50" onClick={() => navigate('/jobs')} />
          <StatCard label="In Progress" value={summary.inProgressJobs} icon={<Clock className="w-5 h-5 text-indigo-600" />} color="bg-indigo-50" onClick={() => navigate('/jobs?status=IN_PROGRESS')} />
          <StatCard label="Unassigned" value={summary.unassignedJobs} icon={<AlertCircle className="w-5 h-5 text-amber-600" />} color="bg-amber-50" onClick={() => navigate('/jobs?status=PENDING')} />
          <StatCard label="Completed" value={summary.completedJobs} icon={<CheckCircle2 className="w-5 h-5 text-green-600" />} color="bg-green-50" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
          <StatCard label="Technicians" value={summary.totalTechnicians} icon={<Users className="w-5 h-5 text-purple-600" />} color="bg-purple-50" onClick={() => navigate('/users?role=TECHNICIAN')} />
          <StatCard label="Clients" value={summary.totalClients} icon={<Users className="w-5 h-5 text-teal-600" />} color="bg-teal-50" onClick={() => navigate('/users?role=CLIENT')} />
          <StatCard label="Overdue" value={summary.overdueJobs} icon={<AlertCircle className="w-5 h-5 text-red-600" />} color="bg-red-50" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Jobs */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-800">Recent Jobs</h2>
              <button onClick={() => navigate('/jobs')} className="text-xs text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1">
                View all <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="divide-y divide-slate-50">
              {recentJobs?.length === 0 && <p className="text-sm text-slate-400 p-5">No jobs yet.</p>}
              {recentJobs?.map((job: any) => (
                <div
                  key={job.id}
                  onClick={() => navigate(`/jobs/${job.id}`)}
                  className="px-5 py-3.5 hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">{job.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{job.client?.name}</p>
                    </div>
                    <StatusBadge status={job.status as JobStatus} size="sm" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Technicians */}
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-800">Technician Workload</h2>
            </div>
            <div className="divide-y divide-slate-50">
              {topTechnicians?.length === 0 && <p className="text-sm text-slate-400 p-5">No technicians yet.</p>}
              {topTechnicians?.map((tech: any, i: number) => (
                <div key={tech.id} className="px-5 py-3.5 flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-400 w-5">#{i + 1}</span>
                  <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 text-xs font-bold">
                    {tech.name.charAt(0)}
                  </div>
                  <span className="flex-1 text-sm font-medium text-slate-700">{tech.name}</span>
                  <span className="text-sm font-bold text-slate-800">{tech.jobCount}</span>
                  <span className="text-xs text-slate-400">jobs</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Technician Dashboard
  const { summary, recentActivity } = d;
  return (
    <div className="animate-fade-in">
      <div className="mb-8">
        <h1 className="page-title">My Dashboard</h1>
        <p className="text-slate-500 mt-1">Your assigned jobs and current workload</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total Assigned" value={summary.totalAssigned} icon={<Briefcase className="w-5 h-5 text-brand-600" />} color="bg-brand-50" />
        <StatCard label="In Progress" value={summary.inProgress} icon={<Clock className="w-5 h-5 text-indigo-600" />} color="bg-indigo-50" onClick={() => navigate('/jobs?status=IN_PROGRESS')} />
        <StatCard label="Pending" value={summary.pending} icon={<AlertCircle className="w-5 h-5 text-amber-600" />} color="bg-amber-50" onClick={() => navigate('/jobs?status=ASSIGNED')} />
        <StatCard label="Completed" value={summary.completed} icon={<CheckCircle2 className="w-5 h-5 text-green-600" />} color="bg-green-50" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Recent Activity</h2>
          <button onClick={() => navigate('/jobs')} className="text-xs text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1">
            View all <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        <div className="divide-y divide-slate-50">
          {recentActivity?.map((job: any) => (
            <div
              key={job.id}
              onClick={() => navigate(`/jobs/${job.id}`)}
              className="px-5 py-3.5 hover:bg-slate-50 cursor-pointer transition-colors flex items-center justify-between gap-2"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800 truncate">{job.title}</p>
                <p className="text-xs text-slate-400 mt-0.5">Updated {formatDistanceToNow(new Date(job.updatedAt), { addSuffix: true })}</p>
              </div>
              <StatusBadge status={job.status as JobStatus} size="sm" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
