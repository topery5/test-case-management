import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { BookOpen, Play, AlertTriangle, TrendingUp, CheckCircle2, XCircle, Clock, Minus } from 'lucide-react';
import { dashboardApi } from '../../api';
import { format, parseISO } from 'date-fns';

const STATUS_COLORS = {
  passed: '#22c55e', failed: '#ef4444', blocked: '#f59e0b',
  skipped: '#8b8fa8', untested: '#3b82f6', in_progress: '#a855f7',
};

function StatCard({ label, value, icon: Icon, color, sub, accent }) {
  return (
    <div className={`stat-card ${accent || ''}`}>
      <div className="stat-header">
        <span className="stat-label">{label}</span>
        <div className="stat-icon" style={{ background: `${color}20`, color }}>
          <Icon size={18} />
        </div>
      </div>
      <div className="stat-value" style={{ color }}>{value ?? '—'}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div style={{ background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 8, padding: '10px 14px', fontSize: '0.8rem' }}>
        <p style={{ marginBottom: 6, fontWeight: 600 }}>{label}</p>
        {payload.map(p => (
          <p key={p.dataKey} style={{ color: p.color }}>{p.name}: {p.value}</p>
        ))}
      </div>
    );
  }
  return null;
};

export default function DashboardPage() {
  const { projectId } = useParams();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', projectId],
    queryFn: () => dashboardApi.getDashboard(projectId),
    refetchInterval: 30000,
  });

  const { data: trends } = useQuery({
    queryKey: ['trends', projectId],
    queryFn: () => dashboardApi.getTrends(projectId, 14),
  });

  const { data: coverage } = useQuery({
    queryKey: ['coverage', projectId],
    queryFn: () => dashboardApi.getCoverage(projectId),
  });

  if (isLoading) return (
    <div className="loading-container">
      <div className="spinner" />
      Loading dashboard...
    </div>
  );

  const d = data || {};
  const pieData = [
    { name: 'Passed', value: d.executions?.passed || 0, color: '#22c55e' },
    { name: 'Failed', value: d.executions?.failed || 0, color: '#ef4444' },
    { name: 'Blocked', value: d.executions?.blocked || 0, color: '#f59e0b' },
    { name: 'Skipped', value: d.executions?.skipped || 0, color: '#8b8fa8' },
    { name: 'Untested', value: d.executions?.untested || 0, color: '#3b82f6' },
  ].filter(p => p.value > 0);

  return (
    <div className="page-content">
      <div className="page-header">
        <div className="page-title">
          <h1>Dashboard</h1>
          <p>Real-time overview of your testing progress</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', display: 'inline-block', animation: 'pulse 2s infinite' }} />
          Live • Updated 30s
        </div>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid" style={{ marginBottom: 'var(--space-6)' }}>
        <StatCard label="Total Test Cases" value={d.testCases?.total} icon={BookOpen} color="var(--color-primary)" accent="primary" sub={`${d.testCases?.active || 0} active`} />
        <StatCard label="Pass Rate" value={`${d.executions?.passRate || 0}%`} icon={TrendingUp} color="var(--color-success)" accent="success" sub={`${d.executions?.testedRunCases || 0} tested / ${d.executions?.totalRunCases || 0} run cases`} />
        <StatCard label="Failed Cases" value={d.executions?.failed || 0} icon={XCircle} color="var(--color-danger)" accent="danger" />
        <StatCard label="Open Bugs" value={d.totalBugs || 0} icon={AlertTriangle} color="var(--color-warning)" accent="warning" sub="linked from Jira" />
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
        {/* Trends */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Execution Trends (14 days)</span>
          </div>
          {(trends?.length || 0) > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={trends} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }}
                  tickFormatter={v => v ? format(parseISO(v), 'MMM d') : ''} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} allowDecimals={false} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="passed" name="Passed" fill="#22c55e" radius={[3, 3, 0, 0]} stackId="a" />
                <Bar dataKey="failed" name="Failed" fill="#ef4444" radius={[0, 0, 0, 0]} stackId="a" />
                <Bar dataKey="blocked" name="Blocked" fill="#f59e0b" radius={[3, 3, 0, 0]} stackId="a" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state" style={{ minHeight: 200, padding: 'var(--space-6)' }}>
              <p style={{ fontSize: '0.8rem' }}>No trend data yet</p>
            </div>
          )}
        </div>

        {/* Status Distribution */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Result Distribution</span>
            {pieData.length > 0 && (
              <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
                {d.executions?.totalRunCases || 0} total run cases
              </span>
            )}
          </div>
          {pieData.length > 0 ? (
            <div>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" nameKey="name">
                    {pieData.map((entry, i) => <Cell key={i} fill={entry.color} stroke="none" />)}
                  </Pie>
                  <Tooltip formatter={(v, n) => [`${v} cases`, n]} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '0 var(--space-4) var(--space-3)' }}>
                {pieData.map(item => {
                  const total = d.executions?.totalRunCases || 1;
                  const pct = ((item.value / total) * 100).toFixed(0);
                  return (
                    <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.75rem' }}>
                      <span style={{ width: 10, height: 10, borderRadius: 2, background: item.color, flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{item.name}</span>
                      <span style={{ fontWeight: 600 }}>{item.value}</span>
                      <span style={{ color: 'var(--color-text-muted)', minWidth: 36, textAlign: 'right' }}>{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="empty-state" style={{ minHeight: 200, padding: 'var(--space-6)' }}>
              <p style={{ fontSize: '0.8rem' }}>No execution data yet</p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
        {/* Recent Executions */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Recent Executions</span>
          </div>
          {d.recentExecutions?.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {d.recentExecutions.map(exec => {
                const total = parseInt(exec.total) || 0;
                const passed = parseInt(exec.passed) || 0;
                const failed = parseInt(exec.failed) || 0;
                const tested = passed + failed;
                const passRate = tested > 0 ? ((passed / tested) * 100).toFixed(1) : 0;
                const progressPct = total > 0 ? Math.round(tested / total * 100) : 0;
                return (
                  <div key={exec.id} style={{ padding: 'var(--space-3)', background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-md)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontWeight: 500, fontSize: '0.875rem' }}>{exec.name}</span>
                      <span className={`badge badge-${exec.status}`}>{exec.status}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      <span>{tested}/{total} tested</span>
                      <span style={{ color: tested > 0 ? '#22c55e' : 'inherit' }}>{passRate}% pass</span>
                    </div>
                    <div className="progress-bar" style={{ position: 'relative' }}>
                      <div className="progress-bar-fill" style={{ width: `${progressPct}%`, background: 'var(--color-border)' }} />
                      <div className="progress-bar-fill passed" style={{ width: `${total > 0 ? Math.round(passed / total * 100) : 0}%`, position: 'absolute', top: 0, left: 0, bottom: 0 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: 'var(--space-6)' }}>
              <p style={{ fontSize: '0.8rem' }}>No executions yet</p>
            </div>
          )}
        </div>

        {/* Test Coverage by Suite */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Suite Coverage</span>
          </div>
          {coverage?.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {coverage.map(suite => {
                const total = parseInt(suite.total_cases) || 0;
                const executed = parseInt(suite.executed_cases) || 0;
                const passed = parseInt(suite.passed_cases) || 0;
                const executedPct = total > 0 ? Math.round(executed / total * 100) : 0;
                const passedPct = total > 0 ? Math.round(passed / total * 100) : 0;
                return (
                  <div key={suite.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: '0.8rem' }}>
                      <span style={{ fontWeight: 500 }}>{suite.name}</span>
                      <span style={{ color: 'var(--color-text-muted)', fontSize: '0.7rem' }}>
                        {passed} passed · {executed} tested / {total} total
                      </span>
                    </div>
                    <div className="progress-bar" style={{ position: 'relative' }}>
                      <div className="progress-bar-fill" style={{ width: `${executedPct}%`, background: 'var(--color-warning)', opacity: 0.3 }} />
                      <div className="progress-bar-fill" style={{ width: `${passedPct}%`, position: 'absolute', top: 0, left: 0, bottom: 0, background: '#22c55e' }} />
                    </div>
                  </div>
                );
              })}
              <div style={{ display: 'flex', gap: 'var(--space-4)', fontSize: '0.65rem', color: 'var(--color-text-muted)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#22c55e', display: 'inline-block' }} /> Passed</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--color-warning)', opacity: 0.5, display: 'inline-block' }} /> Tested</span>
              </div>
            </div>
          ) : (
            <div className="empty-state" style={{ padding: 'var(--space-6)' }}>
              <p style={{ fontSize: '0.8rem' }}>No coverage data yet</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
