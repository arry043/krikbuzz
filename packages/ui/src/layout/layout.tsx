import * as React from "react";
import { ChevronDown, Menu } from "lucide-react";
import { BrandMark, BrandWordmark } from "../icons/BrandMark";
import { Button, IconButton } from "../primitives/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../primitives/form-controls";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "../primitives/overlays";
import { cn } from "../utilities/cn";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon?: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  badge?: string;
}

export function BrandLogo({
  href = "/",
  variant = "paper",
  className,
}: {
  href?: string;
  variant?: "paper" | "pitch";
  className?: string;
}) {
  return (
    <a
      href={href}
      className={cn(
        "inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[6px] px-1 focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
        className,
      )}
    >
      <BrandMark size={24} variant={variant} label="" />
      <BrandWordmark variant={variant} size="md" />
      <span className="sr-only"> home</span>
    </a>
  );
}

export function AppHeader({
  left,
  right,
  className,
}: {
  left: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("border-b border-[var(--kb-rule)] bg-[var(--kb-paper)]", className)}>
      <div className="mx-auto flex h-[56px] max-w-[1440px] items-center justify-between gap-2 px-3 sm:h-[58px] sm:gap-3 sm:px-4 md:px-6 lg:px-8">
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">{left}</div>
        {right ? <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">{right}</div> : null}
      </div>
    </header>
  );
}

export function PageContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-[1440px] px-3 sm:px-4 md:px-6 lg:px-8", className)}>
      {children}
    </div>
  );
}

export function AppShell({
  header,
  leftRail,
  rightRail,
  bottomNav,
  children,
  className,
}: {
  header: React.ReactNode;
  leftRail?: React.ReactNode;
  rightRail?: React.ReactNode;
  bottomNav?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]", className)}>
      {header}
      <PageContainer className="py-4 pb-24 md:py-6 md:pb-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_328px] lg:gap-8 xl:grid-cols-[200px_1fr_336px]">
          {leftRail ? (
            <aside aria-label="Fixture navigation" className="hidden xl:block">
              {leftRail}
            </aside>
          ) : null}
          <main id="main-content" tabIndex={-1} className="min-w-0 focus:outline-none">
            {children}
          </main>
          {rightRail ? (
            <aside aria-label="Predictions and fan rail" className="hidden lg:block">
              {rightRail}
            </aside>
          ) : null}
        </div>
      </PageContainer>
      {bottomNav}
    </div>
  );
}

export function MainContent({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={cn("min-w-0 space-y-6 focus:outline-none", className)}
    >
      {children}
    </main>
  );
}

export function SectionHeader({
  heading: Heading = "h2",
  title,
  subtitle,
  action,
  accentRule = false,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  accentRule?: boolean;
  heading?: "h1" | "h2";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-3 border-b border-[var(--kb-rule)] pb-2.5",
        accentRule && "border-l-[3px] border-l-[var(--kb-marker)] pl-3",
        className,
      )}
    >
      <div>
        <Heading className="kb-type-section text-[var(--kb-ink)]">{title}</Heading>
        {subtitle ? <p className="mt-0.5 text-sm text-[var(--kb-secondary)]">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function EditorialDivider({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-[var(--kb-rule)]", className)} />;
}

export function DesktopNavigation({
  items,
  label = "Primary navigation",
  className,
}: {
  items: NavItem[];
  label?: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn("space-y-1", className)}>
      {items.map((item) =>
        item.disabled ? (
          <span
            key={item.id}
            aria-disabled="true"
            className="flex min-h-[44px] items-center justify-between gap-2 px-3 py-2 text-sm text-[var(--kb-secondary)] opacity-75"
          >
            <span className="flex items-center gap-2">
              {item.icon}
              <span>{item.label}</span>
            </span>
            {item.badge ? (
              <span className="text-[11px] font-semibold uppercase tracking-wide">
                {item.badge}
              </span>
            ) : null}
          </span>
        ) : (
          <a
            key={item.id}
            href={item.href}
            aria-current={item.active ? "page" : undefined}
            className={cn(
              "flex min-h-[44px] items-center justify-between gap-2 rounded-[6px] px-3 py-2 text-sm font-semibold transition-colors",
              item.active
                ? "border-l-[3px] border-l-[var(--kb-pitch)] bg-[var(--kb-wash)] text-[var(--kb-pitch)]"
                : "text-[var(--kb-ink)] hover:bg-[var(--kb-wash)]",
              "focus-visible:outline-[3px] focus-visible:outline-offset-[2px] focus-visible:outline-[var(--kb-focus-paper)]",
            )}
          >
            <span className="flex items-center gap-2">
              {item.icon}
              <span>{item.label}</span>
            </span>
            {item.badge ? (
              <span className="rounded-[2px] bg-[var(--kb-paper)] px-1.5 py-0.5 text-[11px] font-bold uppercase text-[var(--kb-secondary)]">
                {item.badge}
              </span>
            ) : null}
          </a>
        ),
      )}
    </nav>
  );
}

export function MobileBottomNavigation({
  items,
  label = "Mobile navigation",
  hiddenWhenKeyboardOpen = false,
  className,
}: {
  items: NavItem[];
  label?: string;
  hiddenWhenKeyboardOpen?: boolean;
  className?: string;
}) {
  if (hiddenWhenKeyboardOpen) return null;

  return (
    <nav
      aria-label={label}
      className={cn(
        "fixed inset-x-0 bottom-0 z-[var(--kb-z-bottom-nav)] border-t border-[var(--kb-rule)] bg-[var(--kb-paper)] pb-[env(safe-area-inset-bottom)] md:hidden",
        className,
      )}
    >
      <ul className="grid h-16 grid-cols-5">
        {items.slice(0, 5).map((item) => (
          <li key={item.id} className="flex">
            {item.disabled ? (
              <span
                aria-disabled="true"
                className="flex w-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-[var(--kb-secondary)] opacity-65"
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
            ) : (
              <a
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={cn(
                  "flex w-full flex-col items-center justify-center gap-1 border-t-[3px] px-1 text-[11px] font-semibold transition-colors",
                  item.active
                    ? "border-t-[var(--kb-pitch)] text-[var(--kb-pitch)]"
                    : "border-t-transparent text-[var(--kb-secondary)] hover:text-[var(--kb-ink)]",
                  "focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-[var(--kb-focus-paper)]",
                )}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

export interface MatchOption {
  id: string;
  label: string;
}

export function MatchSelector({
  matches,
  value,
  onValueChange,
  className,
}: {
  matches: MatchOption[];
  value: string;
  onValueChange?: (id: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("min-w-[160px] max-w-[240px]", className)}>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger
          aria-label="Select match"
          className="min-h-[44px] py-1.5 text-sm font-semibold"
        >
          <SelectValue placeholder="Select match" />
        </SelectTrigger>
        <SelectContent>
          {matches.map((m) => (
            <SelectItem key={m.id} value={m.id}>
              {m.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function ResponsiveDrawer({
  title,
  triggerLabel = "Open navigation",
  children,
}: {
  title: string;
  triggerLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <IconButton label={triggerLabel} className="xl:hidden">
          <Menu className="h-5 w-5" aria-hidden="true" />
        </IconButton>
      </SheetTrigger>
      <SheetContent side="left">
        <SheetTitle>{title}</SheetTitle>
        <div className="mt-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

export function StickyHeader({
  visible,
  children,
  className,
}: {
  visible: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  if (!visible) return null;
  return (
    <div
      className={cn(
        "sticky top-0 z-[var(--kb-z-score-strip)] border-b border-[var(--kb-pitch-hover)] bg-[var(--kb-pitch)] text-[var(--kb-on-pitch)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PanelHeader({
  title,
  meta,
  action,
  headingAs = "h2",
  className,
}: {
  title: string;
  meta?: string;
  action?: React.ReactNode;
  headingAs?: "h2" | "h3";
  className?: string;
}) {
  const Heading = headingAs;
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-[var(--kb-rule)] pb-2",
        className,
      )}
    >
      <div>
        <Heading className="text-base font-bold text-[var(--kb-ink)]">{title}</Heading>
        {meta ? <p className="text-xs text-[var(--kb-secondary)]">{meta}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function ActionBar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t border-[var(--kb-rule)] pt-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function ExpandTrigger({
  label,
  expanded,
  onClick,
}: {
  label: string;
  expanded: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="secondary"
      onClick={onClick}
      aria-expanded={expanded}
      className="w-full justify-between"
    >
      <span>{label}</span>
      <ChevronDown
        className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")}
        aria-hidden="true"
      />
    </Button>
  );
}
