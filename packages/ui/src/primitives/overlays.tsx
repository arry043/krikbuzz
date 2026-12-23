import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { X } from "lucide-react";
import { cn } from "../utilities/cn";

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export const TooltipContent = React.forwardRef<
  React.ComponentRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 6, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        "z-[var(--kb-z-toast)] rounded-[4px] bg-[var(--kb-ink)] px-2.5 py-1.5 text-xs font-medium text-[var(--kb-on-pitch)]",
        className,
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
));
TooltipContent.displayName = "TooltipContent";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-[var(--kb-z-backdrop)] bg-[#15231F]/40 kb-animate-panel",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = "DialogOverlay";

export const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    closeLabel?: string;
  }
>(({ className, children, closeLabel = "Close dialog", ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed top-1/2 left-1/2 z-[var(--kb-z-sheet)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-[12px] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4 shadow-lg sm:p-6 kb-animate-panel",
        "focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
        className,
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close
        aria-label={closeLabel}
        className="absolute top-3 right-3 inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] text-[var(--kb-secondary)] hover:bg-[var(--kb-wash)] hover:text-[var(--kb-ink)] focus-visible:outline-[3px] focus-visible:outline-offset-[2px] focus-visible:outline-[var(--kb-focus-paper)]"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
));
DialogContent.displayName = "DialogContent";

export const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("pr-10 text-xl font-bold text-[var(--kb-ink)]", className)}
    {...props}
  />
));
DialogTitle.displayName = "DialogTitle";

export const DialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("mt-1 text-sm text-[var(--kb-secondary)]", className)}
    {...props}
  />
));
DialogDescription.displayName = "DialogDescription";

/**
 * Sheet (bottom drawer on mobile, side drawer on desktop) backed by Radix Dialog
 * for full focus trapping, Escape-to-close, and trigger focus restoration.
 */
export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;
export const SheetTitle = DialogTitle;
export const SheetDescription = DialogDescription;

export const SheetContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    side?: "bottom" | "right" | "left";
    closeLabel?: string;
  }
>(({ className, children, side = "bottom", closeLabel = "Close panel", ...props }, ref) => {
  const sideClasses =
    side === "bottom"
      ? "inset-x-0 bottom-0 max-h-[85vh] rounded-t-[12px] border-t"
      : side === "right"
        ? "inset-y-0 right-0 h-full w-full max-w-sm border-l"
        : "inset-y-0 left-0 h-full w-full max-w-xs border-r";

  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          "fixed z-[var(--kb-z-sheet)] overflow-y-auto border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4 shadow-lg sm:p-6 kb-animate-panel",
          sideClasses,
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          aria-label={closeLabel}
          className="absolute top-3 right-3 inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] text-[var(--kb-secondary)] hover:bg-[var(--kb-wash)] hover:text-[var(--kb-ink)] focus-visible:outline-[3px] focus-visible:outline-offset-[2px] focus-visible:outline-[var(--kb-focus-paper)]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
});
SheetContent.displayName = "SheetContent";

export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

export const DropdownMenuContent = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>
>(({ className, sideOffset = 6, ...props }, ref) => (
  <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        "z-[var(--kb-z-sheet)] min-w-[12rem] rounded-[6px] border border-[var(--kb-control)] bg-[var(--kb-sheet)] p-1 shadow-md",
        className,
      )}
      {...props}
    />
  </DropdownMenuPrimitive.Portal>
));
DropdownMenuContent.displayName = "DropdownMenuContent";

export const DropdownMenuItem = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item>
>(({ className, ...props }, ref) => (
  <DropdownMenuPrimitive.Item
    ref={ref}
    className={cn(
      "flex min-h-[44px] cursor-pointer select-none items-center rounded-[4px] px-3 py-2 text-sm font-medium text-[var(--kb-ink)] outline-none",
      "focus:bg-[var(--kb-wash)] data-[highlighted]:bg-[var(--kb-wash)]",
      "data-[disabled]:pointer-events-none data-[disabled]:text-[var(--kb-secondary)]",
      className,
    )}
    {...props}
  />
));
DropdownMenuItem.displayName = "DropdownMenuItem";

export const Tabs = TabsPrimitive.Root;

export const TabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      "flex items-center gap-1 overflow-x-auto border-b border-[var(--kb-rule)]",
      className,
    )}
    {...props}
  />
));
TabsList.displayName = "TabsList";

export const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex min-h-[44px] shrink-0 items-center justify-center border-b-[3px] border-transparent px-3.5 text-sm font-semibold text-[var(--kb-secondary)] transition-colors",
      "hover:text-[var(--kb-ink)]",
      "data-[state=active]:border-[var(--kb-pitch)] data-[state=active]:text-[var(--kb-pitch)]",
      "focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-[var(--kb-focus-paper)]",
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = "TabsTrigger";

export const TabsContent = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn("pt-4 focus-visible:outline-none", className)}
    {...props}
  />
));
TabsContent.displayName = "TabsContent";

export interface ToastProps {
  message: string;
  onDismiss?: () => void;
  className?: string;
}

export function Toast({ message, onDismiss, className }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed right-4 bottom-20 z-[var(--kb-z-toast)] flex max-w-sm items-center justify-between gap-3 rounded-[6px] bg-[var(--kb-ink)] px-4 py-3 text-sm font-medium text-[var(--kb-on-pitch)] shadow-md sm:bottom-6",
        className,
      )}
    >
      <span>{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] text-[var(--kb-on-pitch-muted)] hover:text-[var(--kb-on-pitch)] focus-visible:outline-[2px] focus-visible:outline-[var(--kb-focus-pitch)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
