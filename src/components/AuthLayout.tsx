import { useAuth } from "@/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LOGIN_PATH } from "@/const";
import {
  Boxes,
  FlaskConical,
  LogOut,
  Radar,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { AuthLayoutSkeleton } from "./AuthLayoutSkeleton";
import { Button } from "./ui/button";

export const NAV_ITEMS = [
  { icon: FlaskConical, label: "Playground", path: "/playground" },
  { icon: Radar, label: "Auditor", path: "/auditor" },
  { icon: Wand2, label: "Studio", path: "/studio" },
  { icon: Boxes, label: "Catalog", path: "/catalog" },
];

export function FramekraftMark({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="16" cy="16" r="3" fill="#22d3ee" />
      <g className="radar-sweep" style={{ transformOrigin: "16px 16px" }}>
        <path d="M16 16 L16 2" stroke="#22d3ee" strokeWidth="1.5" opacity="0.9" />
      </g>
      <circle cx="16" cy="16" r="7" stroke="#1a2540" strokeWidth="1" />
      <circle cx="16" cy="16" r="11" stroke="#1a2540" strokeWidth="1" strokeDasharray="2 3" />
      <circle cx="16" cy="16" r="15" stroke="#1a2540" strokeWidth="1" />
    </svg>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { isLoading, user, logout } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLayoutSkeleton />;
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[100dvh] bg-ink scanlines">
        <div className="flex flex-col items-center gap-8 p-8 max-w-md w-full">
          <div className="flex items-center gap-3">
            <FramekraftMark size={34} />
            <span className="mono text-sm tracking-[0.3em] text-paper">FRAMEKRAFT</span>
          </div>
          <div className="flex flex-col items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-center text-paper">
              Director access required
            </h1>
            <p className="text-sm text-fog text-center max-w-sm leading-relaxed">
              The Tensor Playground persists sessions, telemetry and audit trails
              per operator. Sign in to enter the console.
            </p>
          </div>
          <Button
            onClick={() => {
              window.location.href = LOGIN_PATH;
            }}
            size="lg"
            className="w-full mono tracking-widest text-xs h-12"
          >
            SIGN IN
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] min-h-[100dvh] bg-ink flex flex-col overflow-hidden">
      <header className="h-14 shrink-0 border-b border-hairline bg-panel/80 backdrop-blur sticky top-0 z-40">
        <div className="h-full flex items-center gap-4 px-3 sm:px-5">
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal rounded-sm"
            aria-label="Framekraft home"
          >
            <FramekraftMark />
            <span className="mono text-xs tracking-[0.28em] text-paper hidden xs:inline sm:inline">
              FRAMEKRAFT
            </span>
          </Link>
          <span className="mono text-[10px] tracking-[0.2em] text-fog border border-hairline rounded px-1.5 py-0.5 hidden md:inline">
            PROTOTYPE v0.6
          </span>
          <nav className="flex-1 flex items-center gap-1 overflow-x-auto" aria-label="Console">
            {NAV_ITEMS.map(item => {
              const active = location.pathname.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 h-9 px-3 rounded-md mono text-[11px] tracking-[0.14em] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal ${
                    active
                      ? "bg-raised text-signal"
                      : "text-fog hover:text-paper hover:bg-raised/60"
                  }`}
                >
                  <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label.toUpperCase()}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-3 shrink-0">
            <span className="mono text-[10px] tracking-widest text-mint items-center gap-1.5 hidden lg:flex">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              AUDITOR LIVE
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="flex items-center gap-2.5 rounded-md px-1.5 py-1 hover:bg-raised transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
                  aria-label="Account menu"
                >
                  <Avatar className="h-7 w-7 border border-hairline">
                    <AvatarFallback className="text-[10px] mono bg-raised text-signal">
                      {user?.name?.charAt(0).toUpperCase() ?? "?"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="mono text-[11px] text-fog max-w-[120px] truncate hidden sm:inline">
                    {user?.name ?? "operator"}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-raised border-hairline">
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer text-alert focus:text-alert mono text-xs"
                >
                  <LogOut className="mr-2 h-3.5 w-3.5" />
                  SIGN OUT
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main className="flex-1 flex flex-col min-h-0">{children}</main>
    </div>
  );
}
