import { createBrowserRouter } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { AssistantPage } from '@/features/assistant/AssistantPage';
import { ComingSoonPage } from '@/features/coming-soon/ComingSoonPage';
import { CheckoutPage } from '@/features/checkout/CheckoutPage';
import { BookingsPage } from '@/features/dashboard/BookingsPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { FlightDetailPage } from '@/features/dashboard/FlightDetailPage';
import { PaymentsPage } from '@/features/dashboard/PaymentsPage';
import { HomePage } from '@/features/home/HomePage';
import { ReservationsPage } from '@/features/reservations/ReservationsPage';
import { SeatsPage } from '@/features/holds/SeatsPage';
import { SearchPage } from '@/features/search/SearchPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'buscar', element: <SearchPage /> },
      { path: 'asientos', element: <SeatsPage /> },
      { path: 'reservar', element: <CheckoutPage /> },
      { path: 'admin', element: <DashboardPage /> },
      { path: 'admin/bookings', element: <BookingsPage /> },
      { path: 'admin/payments', element: <PaymentsPage /> },
      { path: 'admin/flights/:flightId', element: <FlightDetailPage /> },
      { path: 'asistente', element: <AssistantPage /> },
      { path: 'reservas', element: <ReservationsPage /> },
      { path: 'proximamente/:product', element: <ComingSoonPage /> },
      { path: ':page', element: <ComingSoonPage /> },
    ],
  },
]);
