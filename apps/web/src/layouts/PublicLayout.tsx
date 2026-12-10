import { Link, Outlet, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useAuthStore } from '../store/auth';

const NAV_LINKS = [
  { label: 'Features', to: '/features' },
  { label: 'AI Agents', to: '/ai-agents' },
  { label: 'Integrations', to: '/integrations' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Contact', to: '/contact' },
];

export function PublicLayout() {
  const { pathname } = useLocation();
  const user = useAuthStore((s) => s.user);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111827]">
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-[#E5E7EB]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#111827] flex items-center justify-center text-white font-display font-bold text-sm">
              N
            </div>
            <span className="font-display font-bold text-base tracking-tight">Neqtra AI</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm transition-colors ${
                  pathname === item.to
                    ? 'text-[#111827] font-semibold'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/app">
                <Button size="sm">
                  Open Dashboard <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">
                    Start free trial <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#E5E7EB] bg-[#F8F9FB]">
        <div className="max-w-6xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-md bg-[#111827] flex items-center justify-center text-white font-display font-bold text-xs">
                N
              </div>
              <span className="font-display font-bold text-sm">Neqtra AI</span>
            </div>
            <p className="text-xs text-[#6B7280] leading-relaxed">
              Your AI Sales Team. Always On. Autonomous multi-tenant AI sales and lead management
              built for modern revenue teams and agencies.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#111827] mb-3">
              Product
            </h4>
            <ul className="space-y-2 text-xs text-[#4B5563]">
              <li><Link to="/features" className="hover:text-[#111827]">Features</Link></li>
              <li><Link to="/ai-agents" className="hover:text-[#111827]">AI Agents</Link></li>
              <li><Link to="/integrations" className="hover:text-[#111827]">Integrations</Link></li>
              <li><Link to="/pricing" className="hover:text-[#111827]">Pricing</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#111827] mb-3">
              Company
            </h4>
            <ul className="space-y-2 text-xs text-[#4B5563]">
              <li><Link to="/contact" className="hover:text-[#111827]">Contact Sales</Link></li>
              <li><Link to="/login" className="hover:text-[#111827]">Sign In</Link></li>
              <li><Link to="/register" className="hover:text-[#111827]">Create Account</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#111827] mb-3">
              Legal
            </h4>
            <ul className="space-y-2 text-xs text-[#4B5563]">
              <li><Link to="/privacy" className="hover:text-[#111827]">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-[#111827]">Terms of Service</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#E5E7EB]">
          <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between text-xs text-[#6B7280]">
            <span>© {new Date().getFullYear()} Neqtra AI. All rights reserved.</span>
            <span>Built for strict multi-tenant security & human-in-the-loop control.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
