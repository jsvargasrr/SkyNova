import { createBrowserRouter } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { ComingSoonPage } from '@/features/coming-soon/ComingSoonPage';
import { HomePage } from '@/features/home/HomePage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'proximamente/:product', element: <ComingSoonPage /> },
      { path: ':page', element: <ComingSoonPage /> },
    ],
  },
]);
