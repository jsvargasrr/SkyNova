import type { DashboardCharts } from '@skynova/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCop } from '@/features/search/format';

const ink = '#1D1D1D';
const muted = '#5C5E60';
const line = '#E0E0E0';
const primary = '#E1111C';
const warning = '#F8991D';
const success = '#009056';
const danger = '#B70412';

const flightColors: Record<string, string> = {
  SCHEDULED: success,
  DELAYED: warning,
  CANCELLED: danger,
  SOLD_OUT: primary,
};

const bookingColors: Record<string, string> = {
  DRAFT: muted,
  PENDING_PAYMENT: warning,
  CONFIRMED: success,
  EXPIRED: danger,
  CANCELLED: primary,
};

export function OccupancyCharts({ charts }: { charts: DashboardCharts }) {
  const { t, i18n } = useTranslation();
  const occupancyHeight = Math.max(280, charts.occupancyByFlight.length * 18);
  const sales = charts.salesByDay.map((row) => ({
    ...row,
    label: shortDay(row.date, i18n.language),
  }));
  const flightStatus = charts.flightStatus
    .filter((row) => row.count > 0)
    .map((row) => ({
      ...row,
      label: t(`occupancy.status.${row.status}`),
    }));
  const bookings = charts.bookingsByStatus
    .filter((row) => row.count > 0)
    .map((row) => ({
      ...row,
      label: t(`occupancy.bookingStatus.${row.status}`),
    }));

  return (
    <section className="mt-6">
      <h2 className="text-lg font-semibold">{t('occupancy.chartsTitle')}</h2>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <ChartCard title={t('occupancy.occupancyByFlight')}>
          <div className="max-h-80 overflow-y-auto">
            <div style={{ height: occupancyHeight }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.occupancyByFlight} layout="vertical" margin={{ left: 8, right: 12 }}>
                  <CartesianGrid stroke={line} horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: muted, fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={118}
                    tick={{ fill: ink, fontSize: 11 }}
                  />
                  <Tooltip formatter={(value) => [`${value}%`, t('occupancy.occupancy')]} />
                  <Bar dataKey="occupancyPercent" fill={primary} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ChartCard>
        <ChartCard title={t('occupancy.salesByDay')}>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sales} margin={{ left: 8, right: 8, bottom: 28 }}>
                <CartesianGrid stroke={line} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: muted, fontSize: 11 }}
                  interval={0}
                  angle={-40}
                  textAnchor="end"
                  height={48}
                />
                <YAxis tick={{ fill: muted, fontSize: 11 }} width={72} />
                <Tooltip
                  formatter={(value) => [
                    formatCop(Number(value), i18n.language),
                    t('occupancy.revenue'),
                  ]}
                />
                <Bar dataKey="revenueCop" fill={primary} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        <ChartCard title={t('occupancy.flightStatusChart')}>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={flightStatus} dataKey="count" nameKey="label" innerRadius={48} outerRadius={84}>
                  {flightStatus.map((row) => (
                    <Cell key={row.status} fill={flightColors[row.status] ?? muted} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        <ChartCard title={t('occupancy.topDestinations')}>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.topDestinations} margin={{ left: 8, right: 8 }}>
                <CartesianGrid stroke={line} vertical={false} />
                <XAxis dataKey="destination" tick={{ fill: muted, fontSize: 11 }} />
                <YAxis tick={{ fill: muted, fontSize: 11 }} allowDecimals={false} />
                <Tooltip formatter={(value) => [value, t('occupancy.booked')]} />
                <Bar dataKey="bookedSeats" fill={primary} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        <ChartCard title={t('occupancy.bookingsByStatus')}>
          <p className="mb-2 text-xs text-muted">{t('occupancy.bookingsHint')}</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={bookings} dataKey="count" nameKey="label" innerRadius={48} outerRadius={84}>
                  {bookings.map((row) => (
                    <Cell key={row.status} fill={bookingColors[row.status] ?? muted} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </section>
  );
}

function shortDay(isoDate: string, language: string): string {
  const locale = language === 'en' ? 'en-US' : language === 'pt' ? 'pt-BR' : 'es-CO';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'America/Bogota',
  }).format(new Date(`${isoDate}T12:00:00Z`));
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="rounded-3xl border border-line bg-white p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="mt-3">{children}</div>
    </article>
  );
}
