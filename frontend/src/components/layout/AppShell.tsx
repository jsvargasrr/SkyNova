import { Outlet } from 'react-router';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { ProductNav } from '@/components/layout/ProductNav';

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <ProductNav />
      <Outlet />
      <Footer />
    </div>
  );
}
