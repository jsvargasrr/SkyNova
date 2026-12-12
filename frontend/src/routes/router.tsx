import { createBrowserRouter } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { ComingSoonPage } from '@/features/coming-soon/ComingSoonPage';
import { CheckoutPage } from '@/features/checkout/CheckoutPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { HomePage } from '@/features/home/HomePage';
import { SearchPage } from '@/features/search/SearchPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'buscar', element: <SearchPage /> },
      { path: 'reservar', element: <CheckoutPage /> },
      { path: 'admin', element: <DashboardPage /> },
      { path: 'proximamente/:product', element: <ComingSoonPage /> },
      { path: ':page', element: <ComingSoonPage /> },
    ],
  },
]);
