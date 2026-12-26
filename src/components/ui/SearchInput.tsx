import type { InputHTMLAttributes, ReactNode } from 'react';
import { forwardRef } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/cn';

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  trailing?: ReactNode;
  wrapClassName?: string;
  inputClassName?: string;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { trailing, wrapClassName, inputClassName, ...rest },
  ref,
) {
  return (
    <div
      className={cn(
        'flex h-11 items-center gap-2.5 rounded-full border border-line-2 bg-surface pr-2.5 pl-4 transition focus-within:border-forest focus-within:ring-[3px] focus-within:ring-forest/14',
        wrapClassName,
      )}
    >
      <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        className={cn('h-full min-w-0 flex-1 bg-transparent text-[12.5px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-faint [&::-webkit-search-cancel-button]:hidden', inputClassName)}
        {...rest}
      />
      {trailing}
    </div>
  );
});
