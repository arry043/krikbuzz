import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import * as SelectPrimitive from "@radix-ui/react-select";
import * as SeparatorPrimitive from "@radix-ui/react-separator";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "../utilities/cn";

export const Checkbox = React.forwardRef<
  React.ComponentRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      "peer inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-[var(--kb-control)] bg-[var(--kb-sheet)]",
      "data-[state=checked]:border-[var(--kb-pitch)] data-[state=checked]:bg-[var(--kb-pitch)] data-[state=checked]:text-[var(--kb-on-pitch)]",
      "focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
      "disabled:cursor-not-allowed disabled:border-[var(--kb-rule)] disabled:bg-[var(--kb-paper)]",
      className,
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
      <Check className="h-4 w-4" aria-hidden="true" />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = "Checkbox";

export const RadioGroup = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>
>(({ className, ...props }, ref) => (
  <RadioGroupPrimitive.Root ref={ref} className={cn("grid gap-2", className)} {...props} />
));
RadioGroup.displayName = "RadioGroup";

export const RadioGroupItem = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <RadioGroupPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex min-h-[48px] items-center justify-center gap-2 rounded-[6px] border border-[var(--kb-control)] bg-[var(--kb-sheet)] px-3 py-2 text-base font-semibold text-[var(--kb-ink)] transition-colors",
      "hover:bg-[var(--kb-wash)]",
      "data-[state=checked]:border-[var(--kb-pitch)] data-[state=checked]:bg-[var(--kb-wash)] data-[state=checked]:text-[var(--kb-pitch)] data-[state=checked]:shadow-[inset_0_0_0_1px_var(--kb-pitch)]",
      "focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
      "disabled:cursor-not-allowed disabled:border-[var(--kb-rule)] disabled:bg-[var(--kb-paper)] disabled:text-[var(--kb-secondary)]",
      className,
    )}
    {...props}
  >
    <RadioGroupPrimitive.Indicator className="inline-flex items-center">
      <Check className="h-4 w-4 text-[var(--kb-pitch)]" aria-hidden="true" />
    </RadioGroupPrimitive.Indicator>
    {children}
  </RadioGroupPrimitive.Item>
));
RadioGroupItem.displayName = "RadioGroupItem";

export const Switch = React.forwardRef<
  React.ComponentRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      "peer inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border border-[var(--kb-control)] bg-[var(--kb-rule)] p-0.5 transition-colors",
      "data-[state=checked]:border-[var(--kb-pitch)] data-[state=checked]:bg-[var(--kb-pitch)]",
      "focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
      "disabled:cursor-not-allowed disabled:opacity-60",
      className,
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb className="pointer-events-none block h-5 w-5 rounded-full bg-[var(--kb-sheet)] transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0" />
  </SwitchPrimitive.Root>
));
Switch.displayName = "Switch";

export const Select = SelectPrimitive.Root;
export const SelectValue = SelectPrimitive.Value;

export const SelectTrigger = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex min-h-[48px] w-full items-center justify-between gap-2 rounded-[6px] border border-[var(--kb-control)] bg-[var(--kb-sheet)] px-3 py-2 text-base text-[var(--kb-ink)]",
      "focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
      "disabled:cursor-not-allowed disabled:bg-[var(--kb-paper)] disabled:text-[var(--kb-secondary)]",
      className,
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="h-4 w-4 text-[var(--kb-secondary)]" aria-hidden="true" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = "SelectTrigger";

export const SelectContent = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = "popper", ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      position={position}
      className={cn(
        "z-[var(--kb-z-sheet)] max-h-64 min-w-[8rem] overflow-hidden rounded-[6px] border border-[var(--kb-control)] bg-[var(--kb-sheet)] shadow-md",
        className,
      )}
      {...props}
    >
      <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
));
SelectContent.displayName = "SelectContent";

export const SelectItem = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex min-h-[44px] cursor-pointer select-none items-center rounded-[4px] py-2 pl-8 pr-3 text-sm font-medium text-[var(--kb-ink)] outline-none",
      "focus:bg-[var(--kb-wash)] data-[highlighted]:bg-[var(--kb-wash)]",
      className,
    )}
    {...props}
  >
    <span className="absolute left-2 inline-flex h-4 w-4 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-4 w-4 text-[var(--kb-pitch)]" aria-hidden="true" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
));
SelectItem.displayName = "SelectItem";

export const Separator = React.forwardRef<
  React.ComponentRef<typeof SeparatorPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root>
>(({ className, orientation = "horizontal", decorative = true, ...props }, ref) => (
  <SeparatorPrimitive.Root
    ref={ref}
    decorative={decorative}
    orientation={orientation}
    className={cn(
      "shrink-0 bg-[var(--kb-rule)]",
      orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
      className,
    )}
    {...props}
  />
));
Separator.displayName = "Separator";
