import { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
import { Search, Moon, Sun, ArrowRight, Lock, Command as CommandIcon } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export function CommandPalette({ open, onOpenChange, navGroups, isLocked, dark, onToggleDark, extraActions = [] }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onOpenChange]);

  useEffect(() => {
    if (!open) setSearch('');
  }, [open]);

  const runCommand = (fn) => {
    onOpenChange(false);
    fn();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 overflow-hidden max-w-xl">
        <Command className="flex flex-col w-full bg-transparent text-zinc-900 dark:text-zinc-100" loop>
          <div className="flex items-center gap-2.5 border-b border-zinc-200/80 dark:border-white/[0.08] px-4 py-3">
            <Search className="h-4 w-4 text-zinc-400 shrink-0" />
            <Command.Input
              value={search}
              onValueChange={setSearch}
              placeholder="Jump to page or run command..."
              className="flex-1 bg-transparent text-[13px] outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
              autoFocus
            />
            <kbd className="hidden sm:inline-flex items-center rounded border border-zinc-200 dark:border-white/[0.1] bg-zinc-100/80 dark:bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[340px] overflow-y-auto p-1.5 space-y-1.5">
            <Command.Empty className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No matching pages or commands found.
            </Command.Empty>

            {navGroups.map((group) => (
              <Command.Group
                key={group.label}
                heading={group.label}
                className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-zinc-400"
              >
                {group.items.map(({ to, icon: Icon, label, feature }) => {
                  const locked = isLocked?.(feature);
                  return (
                    <Command.Item
                      key={to}
                      value={`${group.label} ${label} ${to}`}
                      onSelect={() => runCommand(() => navigate(to))}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] cursor-pointer transition-colors aria-selected:bg-zinc-900 aria-selected:text-white dark:aria-selected:bg-white/[0.1] dark:aria-selected:text-zinc-50',
                        locked && 'opacity-65'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 opacity-75 shrink-0" />
                      <span className="flex-1 font-medium">{label}</span>
                      {locked ? (
                        <Lock className="h-3 w-3 opacity-60" />
                      ) : (
                        <ArrowRight className="h-3 w-3 opacity-40" />
                      )}
                    </Command.Item>
                  );
                })}
              </Command.Group>
            ))}

            <Command.Group
              heading="Preferences & Actions"
              className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-zinc-400"
            >
              <Command.Item
                value="toggle theme dark light mode appearance"
                onSelect={() => runCommand(onToggleDark)}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] cursor-pointer transition-colors aria-selected:bg-zinc-900 aria-selected:text-white dark:aria-selected:bg-white/[0.1] dark:aria-selected:text-zinc-50"
              >
                {dark ? <Sun className="h-3.5 w-3.5 opacity-75" /> : <Moon className="h-3.5 w-3.5 opacity-75" />}
                <span className="flex-1 font-medium">
                  Switch to {dark ? 'Light Mode' : 'Dark Mode'}
                </span>
                <span className="font-mono text-[10px] opacity-50">Theme</span>
              </Command.Item>

              {extraActions.map((act) => (
                <Command.Item
                  key={act.id}
                  value={act.keywords || act.label}
                  onSelect={() => runCommand(act.onSelect)}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] cursor-pointer transition-colors aria-selected:bg-zinc-900 aria-selected:text-white dark:aria-selected:bg-white/[0.1] dark:aria-selected:text-zinc-50"
                >
                  {act.icon && <act.icon className="h-3.5 w-3.5 opacity-75" />}
                  <span className="flex-1 font-medium">{act.label}</span>
                  <ArrowRight className="h-3 w-3 opacity-40" />
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>

          <div className="flex items-center justify-between border-t border-zinc-200/80 dark:border-white/[0.08] px-3.5 py-2 text-[11px] text-zinc-400 bg-zinc-50/70 dark:bg-white/[0.02]">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <CommandIcon className="h-3 w-3" /> Quick Jump
            </span>
            <span className="font-mono">↑↓ move · ↵ open · esc close</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
