import { useEffect } from "react";
import {
  Outlet,
  createRootRoute,
  useRouterState,
  useNavigate,
  useLocation,
} from "@tanstack/react-router";
import { Toaster } from "react-hot-toast";
import { LogOut, User } from "lucide-react";
import { TRPCReactProvider } from "~/trpc/react";
import { useAuthStore } from "~/stores/auth";

export const Route = createRootRoute({
  component: RootComponent,
});

function RootComponent() {
  const isFetching = useRouterState({ select: (s) => s.isLoading });
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user, clearAuth } = useAuthStore();

  // Check if current route is public
  const isPublicRoute = location.pathname === "/login" || location.pathname === "/register";

  // Handle authentication-based redirects
  useEffect(() => {
    // Redirect to login if not authenticated and not on public route
    if (!isAuthenticated && !isPublicRoute) {
      navigate({ to: "/login" });
    }
    // Redirect to home if authenticated and on public route
    else if (isAuthenticated && isPublicRoute) {
      navigate({ to: "/" });
    }
  }, [isAuthenticated, isPublicRoute, navigate]);

  const handleLogout = () => {
    clearAuth();
    navigate({ to: "/login" });
  };

  if (isFetching) {
    return <div>Loading...</div>;
  }

  return (
    <TRPCReactProvider>
      <Toaster position="top-right" />
      
      {isAuthenticated && (
        <div className="bg-white border-b border-gray-200">
          <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-end">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <User size={16} />
                <span>{user?.name}</span>
                <span className="text-gray-400">({user?.email})</span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-800 px-3 py-1 rounded-md hover:bg-gray-100"
              >
                <LogOut size={16} />
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
      
      <Outlet />
    </TRPCReactProvider>
  );
}
