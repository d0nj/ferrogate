import {
  Children,
  isValidElement,
  useEffect,
  useState,
  type ComponentType,
  type CSSProperties,
  type ElementType,
  type ReactElement,
  type ReactNode,
  type SVGProps,
} from 'react'

import { Check, ChevronDown, Copy, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'

import {
  AlertDialog as ShadcnAlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge as ShadcnBadge } from '@/components/ui/badge'
import { Button as ShadcnButton } from '@/components/ui/button'
import { Checkbox as ShadcnCheckbox } from '@/components/ui/checkbox'
import {
  Dialog as DialogPrimitive,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu as DropdownMenuPrimitive,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress as ShadcnProgress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Slider as ShadcnSlider } from '@/components/ui/slider'
import { Switch as ShadcnSwitch } from '@/components/ui/switch'
import {
  Table as ShadcnTable,
  TableBody as ShadcnTableBody,
  TableCell as ShadcnTableCell,
  TableHead as ShadcnTableHead,
  TableHeader as ShadcnTableHeader,
  TableRow as ShadcnTableRow,
} from '@/components/ui/table'
import { Tabs, TabsList as ShadcnTabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

type Space = 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10
type Align = 'start' | 'center' | 'end' | 'stretch'
type Justify = 'start' | 'center' | 'end' | 'between'

function space(value: Space | undefined) {
  return value === undefined ? undefined : `${value * 4}px`
}

const justifyMap: Record<string, string> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
}

const alignMap: Record<string, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
}

interface StackProps {
  children?: ReactNode
  gap?: Space
  vAlign?: Align
  hAlign?: Justify
  justify?: Justify
  align?: Align
  wrap?: boolean | 'wrap' | 'nowrap'
  padding?: Space
  paddingInline?: Space
  paddingBlock?: Space
  paddingBlockStart?: Space
  paddingInlineStart?: Space
  width?: number | string
  height?: number | string
  maxWidth?: number | string
  minHeight?: number | string
  className?: string
  style?: CSSProperties
  as?: ElementType
  isScrollable?: boolean
  variant?: string
}

function layoutStyle({
  gap,
  padding,
  paddingInline,
  paddingBlock,
  paddingBlockStart,
  paddingInlineStart,
  width,
  height,
  maxWidth,
  minHeight,
  style,
}: StackProps): CSSProperties {
  return {
    gap: space(gap),
    padding: space(padding),
    paddingInline: space(paddingInline),
    paddingBlock: space(paddingBlock),
    paddingBlockStart: space(paddingBlockStart),
    paddingInlineStart: space(paddingInlineStart),
    width,
    height,
    maxWidth,
    minHeight,
    ...style,
  }
}

export function HStack(props: StackProps) {
  const Comp = props.as ?? 'div'
  return (
    <Comp
      className={cn(
        'flex flex-row',
        alignMap[props.vAlign ?? props.align ?? 'stretch'],
        justifyMap[props.hAlign ?? props.justify ?? 'start'],
        props.wrap && 'flex-wrap',
        props.isScrollable && 'overflow-y-auto',
        props.className,
      )}
      style={layoutStyle(props)}
    >
      {props.children}
    </Comp>
  )
}

export function VStack(props: StackProps) {
  const Comp = props.as ?? 'div'
  return (
    <Comp
      className={cn(
        'flex flex-col',
        alignMap[props.hAlign ?? 'stretch'],
        justifyMap[props.vAlign ?? 'start'],
        props.wrap && 'flex-wrap',
        props.isScrollable && 'overflow-y-auto',
        props.className,
      )}
      style={layoutStyle(props)}
    >
      {props.children}
    </Comp>
  )
}

export function Stack(props: StackProps) {
  return <VStack {...props} />
}

export function StackItem({
  size,
  children,
  className,
  ...props
}: StackProps & { size?: 'fill' | 'fit' }) {
  return (
    <div
      className={cn(size === 'fill' && 'min-w-0 flex-1', size === 'fit' && 'shrink-0', className)}
      {...props}
    >
      {children}
    </div>
  )
}

interface GridProps extends StackProps {
  columns?: number | { minWidth: number; max?: number; repeat?: 'fill' | 'fit' }
  rowGap?: Space
  columnGap?: Space
}

export function Grid({ columns = 1, rowGap, columnGap, ...props }: GridProps) {
  const template =
    typeof columns === 'number'
      ? `repeat(${columns}, minmax(0, 1fr))`
      : `repeat(${columns.max ?? 'auto-fill'}, minmax(${columns.minWidth}px, 1fr))`
  return (
    <div
      className={cn('grid', props.className)}
      style={{ ...layoutStyle(props), gridTemplateColumns: template, rowGap: space(rowGap), columnGap: space(columnGap ?? props.gap) }}
    >
      {props.children}
    </div>
  )
}

export function Card({
  children,
  className,
  elevation: _elevation,
  variant,
  ...props
}: StackProps & { elevation?: string; variant?: string }) {
  const sectionVariant =
    variant === 'muted' || variant === 'transparent' || variant === 'section'
      ? variant
      : 'panel'
  return (
    <Section className={className} variant={sectionVariant} {...props}>
      {children}
    </Section>
  )
}

export function Center({ children, minHeight }: { children: ReactNode; minHeight?: number | string }) {
  return (
    <div className="flex w-full items-center justify-center" style={{ minHeight }}>
      {children}
    </div>
  )
}

export function Section({
  children,
  padding = 4,
  variant = 'section',
  dividers,
  className,
  style,
  width,
  maxWidth,
}: StackProps & {
  variant?: 'section' | 'transparent' | 'muted' | 'panel'
  dividers?: Array<'top' | 'bottom' | 'start' | 'end'>
}) {
  return (
    <div
      className={cn(
        'overflow-hidden',
        variant === 'section' && 'border-y bg-transparent',
        variant === 'panel' && 'rounded-[2px] border bg-card',
        variant === 'muted' && 'border-y bg-muted/40',
        dividers?.includes('top') && 'border-t',
        dividers?.includes('bottom') && 'border-b',
        dividers?.includes('start') && 'border-l',
        dividers?.includes('end') && 'border-r',
        className,
      )}
      style={{ ...layoutStyle({ padding, width, maxWidth, style }) }}
    >
      {children}
    </div>
  )
}

type TextSize = '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'

const textSizeMap: Record<TextSize, string> = {
  '2xs': 'text-[11px]',
  xs: 'text-xs',
  sm: 'text-[13px]',
  md: 'text-sm',
  lg: 'text-base',
  xl: 'text-xl',
  '2xl': 'text-2xl',
}

const textColorMap: Record<string, string> = {
  primary: 'text-foreground',
  secondary: 'text-muted-foreground',
  disabled: 'text-muted-foreground/60',
  placeholder: 'text-muted-foreground/60',
  accent: 'text-primary',
  inherit: '',
}

const weightMap: Record<string, string> = {
  normal: 'font-normal',
  medium: 'font-medium',
  semibold: 'font-semibold',
  bold: 'font-bold',
}

interface TextProps {
  children?: ReactNode
  as?: ElementType
  size?: TextSize
  type?: 'body' | 'supporting' | 'large' | 'label' | 'code'
  color?: string
  weight?: 'normal' | 'medium' | 'semibold' | 'bold'
  hasTabularNumbers?: boolean
  maxLines?: number
  className?: string
  style?: CSSProperties
  hasTruncateTooltip?: boolean | string
  wordBreak?: string
  textWrap?: string
}

export function Text({
  children,
  as: Comp = 'span',
  size,
  type,
  color = 'primary',
  weight,
  hasTabularNumbers,
  maxLines,
  className,
  style,
}: TextProps) {
  const resolvedSize: TextSize =
    size ?? (type === 'large' ? 'lg' : type === 'supporting' ? 'sm' : 'md')
  return (
    <Comp
      className={cn(
        type === 'label'
          ? 'font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground'
          : textSizeMap[resolvedSize],
        textColorMap[color] ?? textColorMap.primary,
        weightMap[weight ?? (type === 'label' ? 'medium' : 'normal')],
        hasTabularNumbers && 'tabular-nums',
        maxLines === 1 && 'truncate',
        maxLines && maxLines > 1 && 'line-clamp-[var(--lines)]',
        type === 'code' && 'font-mono text-[13px]',
        className,
      )}
      style={{ ...(maxLines && maxLines > 1 ? ({ '--lines': maxLines } as CSSProperties) : {}), ...style }}
    >
      {children}
    </Comp>
  )
}

export function Heading({
  level,
  children,
  type,
  color = 'primary',
  weight,
  maxLines,
  className,
  style,
  accessibilityLevel,
}: {
  level: 1 | 2 | 3 | 4 | 5 | 6
  children: ReactNode
  type?: 'display-1' | 'display-2' | 'display-3'
  color?: string
  weight?: 'normal' | 'medium' | 'semibold' | 'bold'
  maxLines?: number
  className?: string
  style?: CSSProperties
  accessibilityLevel?: number
  id?: string
  display?: string
  hasCapsize?: boolean
}) {
  const Comp = `h${level}` as ElementType
  const sizes: Record<number, string> = {
    1: 'text-[38px] leading-[1.04] font-semibold',
    2: 'text-[19px] leading-[1.2] font-semibold',
    3: 'text-[15px] font-semibold',
    4: 'text-sm font-semibold',
    5: 'text-sm font-semibold',
    6: 'font-mono text-[10px] font-medium uppercase tracking-[0.08em]',
  }
  const display = type === 'display-1' ? 'text-5xl' : type === 'display-2' ? 'text-4xl' : type === 'display-3' ? 'text-3xl' : ''
  return (
    <Comp
      aria-level={accessibilityLevel}
      className={cn(
        'font-display',
        display || sizes[level],
        textColorMap[color] ?? 'text-foreground',
        weightMap[weight ?? 'semibold'],
        maxLines === 1 && 'truncate',
        className,
      )}
      style={style}
    >
      {children}
    </Comp>
  )
}

export function Link({
  as: Comp = 'a',
  href,
  children,
  className,
  color,
  size,
  weight,
  ...rest
}: {
  as?: ElementType
  href?: string
  children: ReactNode
  className?: string
  color?: string
  size?: TextSize
  weight?: 'normal' | 'medium' | 'semibold' | 'bold'
  [key: string]: unknown
}) {
  const props = Comp === 'a' ? { href } : { to: href }
  return (
    <Comp
      {...props}
      {...(rest as Record<string, unknown>)}
      className={cn(
        'underline decoration-border underline-offset-4 hover:decoration-foreground',
        textColorMap[color ?? 'inherit'],
        size && textSizeMap[size],
        weight && weightMap[weight],
        className,
      )}
    >
      {children}
    </Comp>
  )
}

interface ButtonProps {
  label?: string
  children?: ReactNode
  icon?: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'destructive' | 'link'
  size?: 'sm' | 'md' | 'lg'
  isLoading?: boolean
  isIconOnly?: boolean
  isDisabled?: boolean
  onClick?: () => void
  type?: 'button' | 'submit'
  className?: string
  width?: number | string
  [key: string]: unknown
}

export function Button({
  label,
  children,
  icon,
  variant = 'primary',
  size = 'md',
  isLoading,
  isIconOnly,
  isDisabled,
  onClick,
  type = 'button',
  className,
  ...rest
}: ButtonProps) {
  const variantMap = {
    primary: 'default',
    secondary: 'outline',
    ghost: 'ghost',
    danger: 'destructive',
    destructive: 'destructive',
    link: 'link',
  } as const
  const sizeMap = { sm: 'sm', md: 'default', lg: 'lg' } as const
  return (
    <ShadcnButton
      type={type}
      variant={variantMap[variant]}
      size={isIconOnly ? 'icon-sm' : sizeMap[size]}
      disabled={isDisabled || isLoading}
      aria-label={isIconOnly ? label : undefined}
      title={isIconOnly ? label : undefined}
      onClick={onClick}
      className={className}
      {...(rest as Record<string, unknown>)}
    >
      {isLoading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {!isIconOnly ? (children ?? label) : null}
    </ShadcnButton>
  )
}

export function IconButton({
  label,
  tooltip,
  icon,
  variant = 'ghost',
  size = 'sm',
  onClick,
  className,
  isDisabled,
  isLoading,
}: {
  label: string
  tooltip?: string
  icon: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  onClick?: () => void
  className?: string
  isDisabled?: boolean
  isLoading?: boolean
}) {
  return (
    <Button
      label={label}
      isIconOnly
      icon={icon}
      variant={variant}
      size={size}
      onClick={onClick}
      className={className}
      title={tooltip ?? label}
      isDisabled={isDisabled}
      isLoading={isLoading}
    />
  )
}

export function Icon({
  icon: IconComponent,
  size = 'md',
  className,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  size?: 'xsm' | 'sm' | 'md' | 'lg'
  className?: string
}) {
  const sizes = { xsm: 'size-3', sm: 'size-3.5', md: 'size-4', lg: 'size-5' }
  return <IconComponent className={cn(sizes[size], className)} aria-hidden="true" />
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span role="status" aria-label={label ?? 'Loading'} className="inline-flex items-center gap-2">
      <Loader2 className="size-4 animate-spin" />
      {label ? <span className="text-sm text-muted-foreground">{label}</span> : null}
    </span>
  )
}

export function Badge({
  variant = 'neutral',
  label,
  children,
  className,
}: {
  variant?: string
  label?: string
  children?: ReactNode
  className?: string
}) {
  const tone: Record<string, string> = {
    success: 'border-[color:var(--status-ok)]/40 text-[color:var(--status-ok)]',
    warning: 'border-[color:var(--status-warn)]/40 text-[color:var(--status-warn)]',
    error: 'border-[color:var(--status-err)]/40 text-[color:var(--status-err)]',
    danger: 'border-[color:var(--status-err)]/40 text-[color:var(--status-err)]',
    neutral: 'border-border text-muted-foreground',
    blue: 'border-[color:var(--chart-4)]/40 text-[color:var(--chart-4)]',
    cyan: 'border-[color:var(--chart-6)]/40 text-[color:var(--chart-6)]',
    purple: 'border-primary/40 text-primary',
    pink: 'border-[color:var(--chart-5)]/40 text-[color:var(--chart-5)]',
    green: 'border-[color:var(--status-ok)]/40 text-[color:var(--status-ok)]',
    yellow: 'border-[color:var(--status-warn)]/40 text-[color:var(--status-warn)]',
  }
  return (
    <ShadcnBadge
      variant="outline"
      className={cn('rounded-[2px] bg-transparent', tone[variant] ?? tone.neutral, className)}
    >
      {children ?? label}
    </ShadcnBadge>
  )
}

export function StatusDot({
  variant = 'neutral',
  label,
  icon,
  tooltip,
}: {
  variant?: 'success' | 'warning' | 'error' | 'accent' | 'neutral'
  label: string
  icon?: ReactNode
  tooltip?: string
  isPulsing?: boolean
}) {
  const tone: Record<string, string> = {
    success: 'bg-emerald-500 text-white',
    warning: 'bg-amber-500 text-white',
    error: 'bg-destructive text-white',
    accent: 'bg-primary text-primary-foreground',
    neutral: 'bg-muted-foreground/50 text-transparent',
  }
  return (
    <span
      role="img"
      aria-label={label}
      title={tooltip ?? label}
      className={cn('inline-flex size-2.5 shrink-0 items-center justify-center rounded-[2px]', tone[variant])}
    >
      {icon ? <span className="[&_svg]:size-2">{icon}</span> : null}
    </span>
  )
}

export function Token({
  label,
  size = 'md',
  color = 'default',
}: {
  label: string
  size?: 'sm' | 'md' | 'lg'
  color?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono font-medium uppercase tracking-[0.08em] text-muted-foreground',
        size === 'sm' ? 'text-[9px]' : 'text-[10px]',
        color === 'purple' && 'border-primary/40 text-primary',
      )}
    >
      {label}
    </span>
  )
}

export function Divider({
  orientation = 'horizontal',
  className,
}: {
  orientation?: 'horizontal' | 'vertical'
  className?: string
  variant?: 'subtle' | 'strong'
  isFullBleed?: boolean
  label?: ReactNode
}) {
  return (
    <div
      role="separator"
      className={cn(
        'shrink-0 bg-border',
        orientation === 'vertical' ? 'w-px self-stretch' : 'h-px w-full',
        className,
      )}
    />
  )
}

export function Banner({
  status = 'info',
  title,
  description,
  children,
  actions,
  isDismissable,
  onDismiss,
}: {
  status?: 'info' | 'success' | 'warning' | 'error'
  title?: ReactNode
  description?: ReactNode
  children?: ReactNode
  actions?: ReactNode
  isDismissable?: boolean
  onDismiss?: () => void
}) {
  const tone = {
    info: 'border-border bg-muted/50 text-foreground',
    success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200',
    warning: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200',
    error: 'border-destructive/30 bg-destructive/10 text-destructive',
  }[status]
  return (
    <div role={status === 'error' ? 'alert' : 'status'} className={cn('rounded-md border px-4 py-3', tone)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {title ? <div className="text-sm font-semibold">{title}</div> : null}
          {description ? <div className="mt-1 text-sm opacity-90">{description}</div> : null}
          {children}
        </div>
        <div className="flex shrink-0 items-start gap-2">
          {actions}
          {isDismissable && onDismiss ? (
            <button type="button" aria-label="Dismiss" onClick={onDismiss} className="rounded-sm p-0.5 hover:bg-black/5">
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  icon,
  actions,
  isCompact,
}: {
  title: string
  description?: ReactNode
  icon?: ReactNode
  actions?: ReactNode
  headingLevel?: number
  isCompact?: boolean
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 text-center', isCompact ? 'py-8' : 'py-14')}>
      {icon ? <div className="mb-3 text-muted-foreground">{icon}</div> : null}
      <div className="text-sm font-semibold">{title}</div>
      {description ? <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p> : null}
      {actions ? <div className="mt-4">{actions}</div> : null}
    </div>
  )
}

export function Code({ children, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <code className={cn('rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[13px]', className)}>
      {children}
    </code>
  )
}

export function CodeBlock({
  code,
  children,
  hasCopyButton,
  isWrapped,
  maxHeight,
  className,
}: {
  code?: string
  children?: ReactNode
  language?: string
  hasCopyButton?: boolean
  isCollapsible?: boolean
  isWrapped?: boolean
  maxHeight?: number
  className?: string
}) {
  const text = code ?? (typeof children === 'string' ? children : '')
  const [copied, setCopied] = useState(false)
  return (
    <div className={cn('relative rounded-md border bg-muted/40', className)}>
      {hasCopyButton ? (
        <button
          type="button"
          className="absolute right-2 top-2 rounded-sm border bg-background p-1.5 text-muted-foreground hover:text-foreground"
          aria-label="Copy"
          onClick={() => {
            void navigator.clipboard.writeText(text)
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </button>
      ) : null}
      <pre
        className={cn('overflow-auto p-3 text-[13px] leading-relaxed', isWrapped && 'whitespace-pre-wrap break-words')}
        style={{ maxHeight }}
      >
        <code>{text}</code>
      </pre>
    </div>
  )
}

export function ProgressBar({
  value,
  variant = 'accent',
  label,
  isLabelHidden,
}: {
  value: number
  variant?: 'accent' | 'warning' | 'error'
  label?: string
  isLabelHidden?: boolean
}) {
  return (
    <div className="w-full">
      {label && !isLabelHidden ? <div className="mb-1 text-xs text-muted-foreground">{label}</div> : null}
      <ShadcnProgress
        value={Math.min(Math.max(value, 0), 100)}
        aria-label={isLabelHidden ? label : undefined}
        className={cn(
          'h-1 gap-0 rounded-none [&_[data-slot=progress-track]]:h-1 [&_[data-slot=progress-track]]:rounded-none [&_[data-slot=progress-track]]:bg-primary/15',
          variant === 'warning' && '[&_[data-slot=progress-indicator]]:bg-amber-500',
          variant === 'error' && '[&_[data-slot=progress-indicator]]:bg-destructive',
        )}
      />
    </div>
  )
}

interface InputBaseProps {
  label: string
  value?: string | number | null
  onChange?: (value: string) => void
  isRequired?: boolean
  size?: string
  hasClear?: boolean
  placeholder?: string
  type?: string
  width?: number | string
  hasAutoFocus?: boolean
  onEnter?: () => void
  autoComplete?: string
  description?: string
  isOptional?: boolean
  isLabelHidden?: boolean
  isDisabled?: boolean
  error?: string | null
  className?: string
}

export function TextInput({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  width,
  hasAutoFocus,
  onEnter,
  autoComplete,
  description,
  isOptional,
  isLabelHidden,
  isDisabled,
  error,
  className,
}: InputBaseProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)} style={{ width }}>
      <Label className={cn(isLabelHidden && 'sr-only')}>
        {label}
        {isOptional ? <span className="ml-1 font-normal text-muted-foreground">optional</span> : null}
      </Label>
      <Input
        type={type}
        value={value ?? ''}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={placeholder}
        autoFocus={hasAutoFocus}
        autoComplete={autoComplete}
        disabled={isDisabled}
        aria-invalid={error ? true : undefined}
        onKeyDown={(event) => {
          if (event.key === 'Enter') onEnter?.()
        }}
      />
      {description ? <span className="text-xs text-muted-foreground">{description}</span> : null}
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </div>
  )
}

export function NumberInput({
  label,
  value,
  onChange,
  placeholder,
  min,
  max,
  step,
  isIntegerOnly,
  width,
  isOptional,
  isDisabled,
}: Omit<InputBaseProps, 'onChange'> & {
  onChange?: (value: number | null) => void
  min?: number
  max?: number
  step?: number
  isIntegerOnly?: boolean
  units?: string
  hasNumberSteppers?: boolean
  hasClear?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5" style={{ width }}>
      <Label>
        {label}
        {isOptional ? <span className="ml-1 font-normal text-muted-foreground">optional</span> : null}
      </Label>
      <Input
        type="number"
        value={value ?? ''}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        disabled={isDisabled}
        onChange={(event) => {
          const raw = event.target.value
          if (raw === '') return onChange?.(null)
          const parsed = Number(raw)
          onChange?.(isIntegerOnly ? Math.trunc(parsed) : parsed)
        }}
      />
    </div>
  )
}

export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  rows,
  isOptional,
  isLabelHidden,
  isDisabled,
  description,
  className,
}: InputBaseProps & { rows?: number }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label className={cn(isLabelHidden && 'sr-only')}>
        {label}
        {isOptional ? <span className="ml-1 font-normal text-muted-foreground">optional</span> : null}
      </Label>
      <Textarea
        value={value ?? ''}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        disabled={isDisabled}
      />
      {description ? <span className="text-xs text-muted-foreground">{description}</span> : null}
    </div>
  )
}

export interface SelectorOptionData {
  value: string
  label?: string
  isDisabled?: boolean
}

type SelectorOption = string | SelectorOptionData

function normalizeOptions(options: SelectorOption[]): SelectorOptionData[] {
  return options.map((option) =>
    typeof option === 'string' ? { value: option } : option,
  )
}

export function Selector({
  label,
  options,
  value,
  onChange,
  width,
  placeholder,
  isDisabled,
  isLabelHidden,
  disabledMessage,
}: {
  label: string
  options: SelectorOption[]
  value?: string | null
  onChange?: (value: string) => void
  width?: number | string
  placeholder?: string
  isDisabled?: boolean
  isLabelHidden?: boolean
  disabledMessage?: string
  hasSearch?: boolean
  hasClear?: boolean
  size?: string
}) {
  const normalized = normalizeOptions(options)
  const emptyValue = '__ferrogate_empty__'
  const current = value ?? ''
  const selectItems = [
    ...(placeholder ? [{ value: emptyValue, label: placeholder }] : []),
    ...normalized.map((option) => ({
      value: option.value === '' ? emptyValue : option.value,
      label: option.label ?? option.value,
    })),
  ]

  return (
    <div className="flex flex-col gap-1.5" style={{ width }}>
      <Label className={cn(isLabelHidden && 'sr-only')}>{label}</Label>
      <Select
        items={selectItems}
        value={current === '' ? emptyValue : current}
        onValueChange={(next) => onChange?.(next === emptyValue ? '' : (next ?? ''))}
        disabled={isDisabled}
      >
        <SelectTrigger className="h-9 w-full" aria-label={label}>
          <SelectValue placeholder={placeholder ?? 'Select…'} />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {placeholder ? <SelectItem value={emptyValue}>{placeholder}</SelectItem> : null}
            {normalized.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value === '' ? emptyValue : option.value}
                disabled={option.isDisabled}
              >
                {option.label ?? option.value}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {isDisabled && disabledMessage ? (
        <span className="text-xs text-muted-foreground">{disabledMessage}</span>
      ) : null}
    </div>
  )
}

export interface SearchableItem {
  id: string
  label: string
}

export function MultiSelector({
  label,
  options,
  value,
  onChange,
  placeholder,
  hasSearch,
  hasCreate,
  description,
}: {
  label: string
  options: SelectorOption[]
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  hasSearch?: boolean
  hasCreate?: boolean
  hasClear?: boolean
  hasSelectAll?: boolean
  description?: string
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const filtered = normalizeOptions(options).filter((option) =>
    (option.label ?? option.value).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const toggle = (next: string) => {
    onChange(value.includes(next) ? value.filter((item) => item !== next) : [...value, next])
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <div className="rounded-md border bg-background">
        <button
          type="button"
          className="flex min-h-9 w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-sm"
          onClick={() => setOpen(!open)}
        >
          <span className={cn('truncate', value.length === 0 && 'text-muted-foreground')}>
            {value.length > 0 ? value.join(', ') : (placeholder ?? 'None')}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
        {open ? (
          <div className="border-t p-2">
            {hasSearch ? (
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                className="mb-2 h-8"
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && hasCreate && query.trim()) {
                    if (!value.includes(query.trim())) onChange([...value, query.trim()])
                    setQuery('')
                  }
                }}
              />
            ) : null}
            <div className="max-h-44 overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="px-2 py-3 text-xs text-muted-foreground">No matches</div>
              ) : (
                filtered.map((option) => {
                  const isChecked = value.includes(option.value)
                  return (
                    <div
                      key={option.value}
                      className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-muted"
                      onClick={() => toggle(option.value)}
                    >
                      <ShadcnCheckbox
                        checked={isChecked}
                        onCheckedChange={() => toggle(option.value)}
                        onClick={(event) => event.stopPropagation()}
                        aria-label={option.label ?? option.value}
                      />
                      <span className="truncate">{option.label ?? option.value}</span>
                    </div>
                  )
                })
              )}
            </div>
            {hasCreate && query.trim() && !filtered.some((option) => option.value === query.trim()) ? (
              <button
                type="button"
                className="mt-1 w-full rounded-sm px-2 py-1.5 text-left text-sm text-primary hover:bg-muted"
                onClick={() => {
                  onChange([...value, query.trim()])
                  setQuery('')
                }}
              >
                Add “{query.trim()}”
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {description ? (
        <span className="text-xs text-muted-foreground">{description}</span>
      ) : null}
    </div>
  )
}

export function Typeahead({
  label,
  value,
  onChange,
  searchSource,
  placeholder,
  isLabelHidden,
  width,
}: {
  label: string
  value?: SearchableItem | null
  onChange?: (item: SearchableItem | null) => void
  searchSource: { search: (query: string) => SearchableItem[]; bootstrap: () => SearchableItem[] }
  placeholder?: string
  isLabelHidden?: boolean
  hasEntriesOnFocus?: boolean
  debounceMs?: number
  emptySearchText?: string | null
  width?: number | string
}) {
  const items = searchSource.bootstrap()
  return (
    <div className="flex flex-col gap-1.5" style={{ width }}>
      <Label className={cn(isLabelHidden && 'sr-only')}>{label}</Label>
      <div className="relative">
        <input
          className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          value={value?.id ?? ''}
          placeholder={placeholder}
          list={`${label}-options`}
          onChange={(event) => {
            const next = event.target.value
            onChange?.(next ? { id: next, label: next } : null)
          }}
        />
        <datalist id={`${label}-options`}>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </datalist>
      </div>
    </div>
  )
}

export function DateInput({
  label,
  value,
  onChange,
  hasClear,
  isOptional,
  isLabelHidden,
}: {
  label: string
  value?: string
  onChange?: (value: string | undefined) => void
  hasClear?: boolean
  isOptional?: boolean
  isLabelHidden?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className={cn(isLabelHidden && 'sr-only')}>
        {label}
        {isOptional ? <span className="ml-1 font-normal text-muted-foreground">optional</span> : null}
      </Label>
      <div className="flex gap-2">
        <Input
          type="date"
          value={value ? value.slice(0, 10) : ''}
          onChange={(event) => onChange?.(event.target.value || undefined)}
        />
        {hasClear && value ? (
          <Button label="Clear" variant="ghost" size="sm" onClick={() => onChange?.(undefined)} />
        ) : null}
      </div>
    </div>
  )
}

export function Switch({
  label,
  value,
  onChange,
  isLabelHidden,
  isDisabled,
  disabledMessage,
  labelTooltip,
}: {
  label: string
  value: boolean
  onChange: (value: boolean) => void
  size?: 'sm' | 'md'
  isLabelHidden?: boolean
  isDisabled?: boolean
  disabledMessage?: string
  labelTooltip?: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <ShadcnSwitch
          checked={value}
          onCheckedChange={onChange}
          disabled={isDisabled}
          aria-label={isLabelHidden ? label : undefined}
        />
        <Label className={cn(isLabelHidden && 'sr-only')} title={labelTooltip}>
          {label}
        </Label>
      </div>
      {isDisabled && disabledMessage ? (
        <span className="text-xs text-muted-foreground">{disabledMessage}</span>
      ) : null}
    </div>
  )
}

export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  valueDisplay,
  formatValue,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  valueDisplay?: string
  formatValue?: (value: number) => string
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <span className="text-xs tabular-nums text-muted-foreground">
          {valueDisplay ?? formatValue?.(value) ?? value}
        </span>
      </div>
      <ShadcnSlider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(next) =>
          onChange(Array.isArray(next) ? (next[0] ?? value) : next)
        }
      />
    </div>
  )
}

export interface TableColumn<T> {
  key: string
  header: ReactNode
  width?: { kind: 'pixel' | 'proportional'; value: number; minWidth?: number }
  align?: 'start' | 'end'
  renderCell?: (item: T) => ReactNode
  sortable?: boolean
}

export type TablePlugin<T> = {
  rowModel?: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  transformBodyRow?: (props: any, item: T) => any
}

export function pixel(value: number) {
  return { kind: 'pixel' as const, value }
}

export function proportional(value: number, options?: { minWidth?: number }) {
  return { kind: 'proportional' as const, value, minWidth: options?.minWidth }
}

export function Table<T extends Record<string, unknown>>({
  data,
  columns,
  idKey,
  emptyState,
  hasHover,
  children,
  className,
}: {
  data?: T[]
  columns?: TableColumn<T>[]
  idKey?: string | ((item: T) => string)
  density?: 'compact' | 'spacious'
  dividers?: 'rows' | 'grid' | 'none'
  hasHover?: boolean
  textOverflow?: 'truncate' | 'wrap'
  emptyState?: ReactNode
  plugins?: unknown
  className?: string
  children?: ReactNode
}) {
  if (children) return <ShadcnTable className={className}>{children}</ShadcnTable>
  if (!data || !columns) return null
  return (
    <ShadcnTable className={className}>
      <ShadcnTableHeader>
        <ShadcnTableRow>
          {columns.map((column) => (
            <ShadcnTableHead
              key={column.key}
              className={cn(
                'px-4 py-2 text-left font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground',
                column.align === 'end' && 'text-right',
              )}
              style={column.width ? { width: column.width.kind === 'pixel' ? column.width.value : undefined, minWidth: column.width.minWidth } : undefined}
            >
              {column.header}
            </ShadcnTableHead>
          ))}
        </ShadcnTableRow>
      </ShadcnTableHeader>
      <ShadcnTableBody>
        {data.length === 0 ? (
          <ShadcnTableRow>
            <ShadcnTableCell colSpan={columns.length} className="p-0 whitespace-normal">
              {emptyState ?? <div className="px-4 py-8 text-center text-sm text-muted-foreground">No rows</div>}
            </ShadcnTableCell>
          </ShadcnTableRow>
        ) : (
          data.map((item, index) => (
            <ShadcnTableRow
              key={String(
                (typeof idKey === 'function'
                  ? idKey(item)
                  : idKey
                    ? item[idKey]
                    : undefined) ?? index,
              )}
              className={cn(hasHover && 'hover:bg-muted/50')}
            >
              {columns.map((column) => (
                <ShadcnTableCell
                  key={column.key}
                  className={cn(
                    'px-4 py-3 align-middle text-[13px] whitespace-normal',
                    column.align === 'end' && 'text-right',
                  )}
                >
                  {column.renderCell ? column.renderCell(item) : String(item[column.key] ?? '')}
                </ShadcnTableCell>
              ))}
            </ShadcnTableRow>
          ))
        )}
      </ShadcnTableBody>
    </ShadcnTable>
  )
}

export function TableHeader({ children, className }: { children: ReactNode; className?: string }) {
  return <ShadcnTableHeader className={className}>{children}</ShadcnTableHeader>
}
export function TableBody({ children, className }: { children: ReactNode; className?: string }) {
  return <ShadcnTableBody className={className}>{children}</ShadcnTableBody>
}
export function TableRow({
  children,
  className,
  isHeaderRow,
  onClick,
}: {
  children: ReactNode
  className?: string
  isHeaderRow?: boolean
  onClick?: () => void
  key?: string | number
}) {
  return (
    <ShadcnTableRow
      onClick={onClick}
      className={cn(isHeaderRow && 'bg-transparent', onClick && 'cursor-pointer hover:bg-muted/40', className)}
    >
      {children}
    </ShadcnTableRow>
  )
}
export function TableHeaderCell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ShadcnTableHead
      className={cn(
        'px-4 py-2 text-left font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground',
        className,
      )}
    >
      {children}
    </ShadcnTableHead>
  )
}
export function TableCell({
  children,
  className,
  colSpan,
}: {
  children: ReactNode
  className?: string
  colSpan?: number
}) {
  return (
    <ShadcnTableCell colSpan={colSpan} className={cn('px-4 py-3 align-middle text-[13px] whitespace-normal', className)}>
      {children}
    </ShadcnTableCell>
  )
}

export type ISODateString = string

export function SegmentedControl({
  label,
  value,
  onChange,
  children,
  size,
}: {
  label?: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
  size?: 'sm' | 'md'
}) {
  const items = Children.toArray(children).filter(
    (child): child is ReactElement<{ value: string; label: string }> => isValidElement(child),
  )
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('inline-flex items-stretch border', size === 'sm' && 'text-xs')}
    >
      {items.map((item) => (
        <button
          key={item.props.value}
          type="button"
          aria-pressed={value === item.props.value}
          onClick={() => onChange(item.props.value)}
          className={cn(
            'border-r px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground transition-colors last:border-r-0 hover:bg-muted hover:text-foreground',
            value === item.props.value &&
              'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground',
          )}
        >
          {item.props.label}
        </button>
      ))}
    </div>
  )
}

export function SegmentedControlItem(_props: { value: string; label: string }) {
  return null
}

export function TabList({
  value,
  onChange,
  children,
  hasDivider,
}: {
  value: string
  onChange: (value: string) => void
  children: ReactNode
  hasDivider?: boolean
}) {
  const items = Children.toArray(children).filter(
    (child): child is ReactElement<{ value: string; label: string; endContent?: ReactNode }> =>
      isValidElement(child),
  )
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next)}>
      <ShadcnTabsList
        variant="line"
        className={cn('h-auto w-full justify-start gap-1 rounded-none p-0', hasDivider && 'border-b')}
      >
        {items.map((item) => (
          <TabsTrigger
            key={item.props.value}
            value={item.props.value}
            className="flex-none rounded-none px-3 py-2"
          >
            {item.props.label}
            {item.props.endContent}
          </TabsTrigger>
        ))}
      </ShadcnTabsList>
    </Tabs>
  )
}

export function Tab(_props: { value: string; label: string; endContent?: ReactNode }) {
  return null
}

export function Dialog({
  isOpen,
  onOpenChange,
  children,
  width,
  maxHeight,
}: {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
  purpose?: string
  label?: string
  width?: number | string
  maxHeight?: number | string
}) {
  return (
    <DialogPrimitive open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0" style={{ maxWidth: width, maxHeight }}>
        {children}
      </DialogContent>
    </DialogPrimitive>
  )
}

export function DialogHeader({
  title,
  subtitle,
  onOpenChange,
  hasDivider,
}: {
  title: string
  subtitle?: string
  onOpenChange?: (open: boolean) => void
  hasDivider?: boolean
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4 px-5 py-4', hasDivider && 'border-b')}>
      <div>
        <DialogTitle className="font-display text-lg font-semibold">{title}</DialogTitle>
        {subtitle ? <DialogDescription className="mt-1 text-[13px]">{subtitle}</DialogDescription> : null}
      </div>
      {onOpenChange ? (
        <button
          type="button"
          aria-label="Close"
          className="rounded-sm p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={() => onOpenChange(false)}
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  )
}

export function Layout({
  header,
  content,
  footer,
}: {
  header?: ReactNode
  content?: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="flex max-h-[85dvh] flex-col">
      {header}
      {content}
      {footer}
    </div>
  )
}

export function LayoutContent({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex-1 overflow-y-auto p-5', className)}>{children}</div>
}

export function LayoutFooter({ children, hasDivider }: { children: ReactNode; hasDivider?: boolean }) {
  return <div className={cn('flex justify-end gap-2 p-4', hasDivider && 'border-t')}>{children}</div>
}

export function Drawer({
  isOpen,
  onOpenChange,
  children,
  width,
  side = 'end',
}: {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
  side?: 'start' | 'end'
  width?: number | string
  label?: string
}) {
  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        side={side === 'end' ? 'right' : 'left'}
        className="gap-0 overflow-hidden p-0"
        style={{ maxWidth: width }}
      >
        {children}
      </SheetContent>
    </Sheet>
  )
}

export function DrawerHeader({
  title,
  subtitle,
  onOpenChange,
}: {
  title: string
  subtitle?: string
  onOpenChange?: (open: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
      <div>
        <SheetTitle className="font-display text-lg font-semibold">{title}</SheetTitle>
        {subtitle ? <p className="mt-1 text-[13px] text-muted-foreground">{subtitle}</p> : null}
      </div>
      {onOpenChange ? (
        <button
          type="button"
          aria-label="Close"
          className="rounded-sm p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={() => onOpenChange(false)}
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  )
}

export function AlertDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  actionLabel,
  isActionLoading,
  onAction,
}: {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  actionLabel: string
  isActionLoading?: boolean
  onAction: () => void
}) {
  return (
    <ShadcnAlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent className="gap-0 p-0">
        <AlertDialogHeader className="place-items-start gap-1 border-b p-5 text-left">
          <AlertDialogTitle className="font-display text-lg font-semibold">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="p-4">
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={isActionLoading} onClick={onAction}>
            {isActionLoading ? <Loader2 className="size-4 animate-spin" /> : null}
            {actionLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </ShadcnAlertDialog>
  )
}

export function DropdownMenu({
  button,
  items,
  menuWidth,
}: {
  button: {
    label: string
    variant?: 'primary' | 'secondary' | 'ghost'
    size?: 'sm' | 'md' | 'lg'
    isDisabled?: boolean
  }
  menuWidth?: number
  items: Array<
    | { type?: 'item'; label: string; onClick: () => void }
    | { type: 'section'; id: string; title: string; items: Array<{ label: string; onClick: () => void }> }
  >
}) {
  const visibleItems = items.filter(
    (item) => item.type !== 'section' || item.items.length > 0,
  )
  return (
    <DropdownMenuPrimitive>
      <DropdownMenuTrigger
        render={
          <ShadcnButton
            variant={button.variant === 'ghost' ? 'ghost' : button.variant === 'primary' ? 'default' : 'outline'}
            size={button.size === 'sm' ? 'sm' : 'default'}
            disabled={button.isDisabled}
          />
        }
      >
        {button.label}
        <ChevronDown className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-80 overflow-x-hidden overflow-y-auto"
        style={{ width: menuWidth ?? 256 }}
      >
        {visibleItems.map((item, index) =>
          item.type === 'section' ? (
            <DropdownMenuGroup key={item.id}>
              {index > 0 ? <DropdownMenuSeparator /> : null}
              <DropdownMenuLabel>{item.title}</DropdownMenuLabel>
              {item.items.map((entry) => (
                <DropdownMenuItem key={entry.label} onClick={entry.onClick}>
                  <span className="min-w-0 flex-1 truncate" title={entry.label}>
                    {entry.label}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          ) : (
            <DropdownMenuItem key={`${item.label}-${index}`} onClick={item.onClick}>
              {item.label}
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenuPrimitive>
  )
}

export function ChatLayout({
  children,
  emptyState,
  composer,
}: {
  children?: ReactNode
  emptyState?: ReactNode
  composer?: ReactNode
}) {
  return (
    <div className="flex h-[calc(100dvh-11rem)] flex-col rounded-[3px] border bg-card">
      <div className="flex-1 overflow-y-auto p-5">
        {children ? children : <div className="flex h-full items-center justify-center">{emptyState}</div>}
      </div>
      <div className="border-t p-4">{composer}</div>
    </div>
  )
}

export function ChatMessageList({ children }: { children: ReactNode; isStreaming?: boolean }) {
  return <div className="flex flex-col gap-4">{children}</div>
}

export function ChatMessage({ children, sender }: { children: ReactNode; sender: string }) {
  return <div className={cn('flex', sender === 'user' ? 'justify-end' : 'justify-start')}>{children}</div>
}

export function ChatMessageBubble({ children }: { children: ReactNode }) {
  return <div className="max-w-[80%] rounded-[3px] border bg-muted/40 px-4 py-2.5 text-sm whitespace-pre-wrap">{children}</div>
}

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  isStopShown,
  placeholder,
  input,
  footerActions,
  status,
}: {
  value: string
  onChange: (value: string) => void
  onSubmit: (value: string) => void
  onStop?: () => void
  isStopShown?: boolean
  placeholder?: string
  input?: ReactNode
  footerActions?: ReactNode
  status?: { type: string; message: string }
}) {
  return (
    <div className="flex flex-col gap-2">
      {input ?? (
        <Input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
      )}
      {status ? <div className="text-xs text-destructive">{status.message}</div> : null}
      <div className="flex items-center justify-between gap-2">
        <div>{footerActions}</div>
        <div className="flex gap-2">
          {isStopShown ? (
            <Button label="Stop" variant="secondary" size="sm" onClick={onStop} />
          ) : (
            <Button label="Send" variant="primary" size="sm" onClick={() => onSubmit(value)} />
          )}
        </div>
      </div>
    </div>
  )
}

export function ChatComposerInput({
  value,
  onChange,
  label,
  placeholder,
  style,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  maxRows?: number
  placeholder?: string
  style?: CSSProperties
}) {
  return (
    <Textarea
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      style={style}
    />
  )
}

export function Item({
  children,
  label,
  labelLines,
  density,
  endContent,
  onClick,
  className,
}: {
  children?: ReactNode
  label?: string
  labelLines?: number
  density?: string
  endContent?: ReactNode
  onClick?: () => void
  className?: string
  [key: string]: unknown
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'flex items-center justify-between gap-2 rounded-md border bg-background px-3 text-sm',
        density === 'compact' ? 'py-1' : 'py-2',
        onClick && 'cursor-pointer hover:bg-muted',
        className,
      )}
    >
      <div className={cn('min-w-0', labelLines === 1 && 'truncate')}>{children ?? label}</div>
      {endContent}
    </div>
  )
}

export function Pagination({
  page,
  onChange,
  totalItems,
  pageSize,
}: {
  page: number
  onChange: (page: number) => void
  totalItems: number
  pageSize: number
  variant?: string
  label?: string
}) {
  const pages = Math.max(1, Math.ceil(totalItems / pageSize))
  return (
    <div className="flex items-center gap-2 text-sm">
      <ShadcnButton variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </ShadcnButton>
      <span className="tabular-nums text-muted-foreground">
        {page} / {pages}
      </span>
      <ShadcnButton variant="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </ShadcnButton>
    </div>
  )
}

export function Breadcrumbs({ children }: { children: ReactNode }) {
  return <nav className="flex items-center gap-2 text-sm text-muted-foreground">{children}</nav>
}

export function BreadcrumbItem({ children, href }: { children: ReactNode; href?: string }) {
  return href ? (
    <a href={href} className="hover:text-foreground">
      {children}
    </a>
  ) : (
    <span className="text-foreground">{children}</span>
  )
}

export function useToast() {
  return (options: { body: string; uniqueID?: string }) => {
    toast(options.body, { id: options.uniqueID })
  }
}

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() =>
    typeof window === 'undefined' ? false : window.matchMedia(query).matches,
  )
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setMatches(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}
