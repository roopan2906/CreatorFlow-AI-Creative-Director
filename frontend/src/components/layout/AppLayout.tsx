import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import type { ConversationSummary } from "@creatorflow/shared";
import { Compass, HardDrive, Menu, MessageSquare, Plus, Settings, Sparkles, X } from "lucide-react";
import { formatRelativeTime } from "../../utils/format";
import { Button } from "../common";

interface AppLayoutProps {
  children: ReactNode;
  conversations: ConversationSummary[];
  historyLoading: boolean;
  historyError: string | null;
  onRetryHistory: () => void;
  onNewChat: () => void;
}

export function AppLayout({
  children,
  conversations,
  historyLoading,
  historyError,
  onRetryHistory,
  onNewChat,
}: AppLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    const menuButton = menuButtonRef.current;
    const closeButton = closeButtonRef.current;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => closeButton?.focus(), 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab") {
        return;
      }

      const focusable = sidebarRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable?.[0];
      const last = focusable?.[focusable.length - 1];
      if (!first || !last) {
        return;
      }
      if (!sidebarRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      menuButton?.focus();
    };
  }, [mobileOpen]);

  const newChat = () => {
    setMobileOpen(false);
    onNewChat();
  };

  return (
    <div className="min-h-screen bg-[#101012] text-zinc-100">
      <a
        href="#main-content"
        className="fixed left-4 top-4 z-50 -translate-y-20 rounded-lg bg-violet-600 px-4 py-2 text-sm focus:translate-y-0"
      >
        Skip to workspace
      </a>

      <header
        className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-800/80 bg-[#101012]/95 px-4 backdrop-blur lg:hidden"
        inert={mobileOpen}
      >
        <button
          ref={menuButtonRef}
          type="button"
          className="rounded-xl border border-zinc-800 p-2 text-zinc-300 hover:bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400"
          onClick={(event) => {
            event.currentTarget.blur();
            setMobileOpen(true);
          }}
          aria-expanded={mobileOpen}
          aria-controls="creatorflow-sidebar"
          aria-label="Open navigation"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-violet-400" aria-hidden="true" />
          CreatorFlow
        </span>
        <div className="w-10" aria-hidden="true" />
      </header>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <aside
        ref={sidebarRef}
        id="creatorflow-sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-zinc-800/80 bg-[#151517] transition-transform duration-200 lg:visible lg:translate-x-0 ${mobileOpen ? "visible translate-x-0" : "invisible -translate-x-full"}`}
        aria-label="CreatorFlow navigation"
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen ? true : undefined}
      >
        <div className="flex h-20 items-center justify-between px-5">
          <button
            type="button"
            onClick={newChat}
            className="flex items-center gap-3 rounded-xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400"
          >
            <span className="rounded-xl border border-violet-800/70 bg-violet-950/40 p-2 text-violet-400">
              <Sparkles className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block font-semibold tracking-tight">CreatorFlow</span>
              <span className="block text-[11px] text-ink-subtle">AI Creative Director</span>
            </span>
          </button>
          <button
            ref={closeButtonRef}
            type="button"
            className="rounded-lg p-2 text-ink-subtle hover:bg-zinc-800 hover:text-zinc-200 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4">
          <Button className="w-full justify-start" onClick={newChat}>
            <Plus className="size-4" aria-hidden="true" />
            New Chat
          </Button>
        </div>

        <nav className="mt-5 space-y-1 px-3" aria-label="Workspace">
          <NavLink
            to="/explore"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400 ${isActive ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"}`
            }
          >
            <Compass className="size-4" aria-hidden="true" />
            Explore Creations
          </NavLink>
          <NavLink
            to="/settings"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400 ${isActive ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"}`
            }
          >
            <Settings className="size-4" aria-hidden="true" />
            Settings
          </NavLink>
        </nav>

        <div className="mt-7 flex min-h-0 flex-1 flex-col px-3">
          <p className="px-3 pb-2 text-[11px] font-semibold tracking-[0.16em] text-ink-subtle uppercase">
            Recent Conversations
          </p>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pb-4">
            {historyLoading ? (
              <div className="space-y-2 px-3" role="status" aria-label="Loading conversations">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="h-14 animate-pulse rounded-xl bg-zinc-900" />
                ))}
              </div>
            ) : null}
            {historyError ? (
              <div className="px-3 py-2 text-xs leading-5 text-red-300">
                <p>{historyError}</p>
                <button type="button" className="mt-2 underline" onClick={onRetryHistory}>
                  Retry loading history
                </button>
              </div>
            ) : null}
            {!historyLoading && !historyError && conversations.length === 0 ? (
              <p className="px-3 py-3 text-xs leading-5 text-ink-subtle">
                No conversations yet. Your recent creative sessions will appear here.
              </p>
            ) : null}
            {conversations.map((conversation) => (
              <NavLink
                key={conversation.id}
                to={`/c/${conversation.id}`}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `group block rounded-xl border px-3 py-3 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400 ${isActive ? "border-zinc-700 bg-zinc-800/80" : "border-transparent hover:border-zinc-800 hover:bg-zinc-900/70"}`
                }
              >
                <span className="flex items-start gap-2">
                  <MessageSquare
                    className="mt-0.5 size-3.5 shrink-0 text-ink-subtle"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-zinc-300">
                      {conversation.title}
                    </span>
                    <span className="mt-1 block text-[11px] text-ink-subtle">
                      {formatRelativeTime(conversation.updatedAt)}
                      {conversation.artifactCount > 0
                        ? ` · ${conversation.artifactCount} creation${conversation.artifactCount === 1 ? "" : "s"}`
                        : ""}
                    </span>
                  </span>
                </span>
              </NavLink>
            ))}
          </div>
        </div>

        <div className="m-4 flex items-center gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3">
          <HardDrive className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
          <div>
            <p className="text-xs font-medium text-zinc-400">Guest workspace</p>
            <p className="mt-0.5 text-[11px] text-ink-subtle">History saved on this server</p>
          </div>
        </div>
      </aside>

      <main id="main-content" className="min-h-screen lg:pl-72" inert={mobileOpen}>
        {children}
      </main>
    </div>
  );
}
