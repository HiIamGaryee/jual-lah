import { useState } from 'react';

/** Avatar with initials fallback and error handling (no stock portraits). */
export function Avatar({
  name,
  src,
  size = 'md',
}: {
  name: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
}): JSX.Element {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
  const sizeCls =
    size === 'sm'
      ? 'size-8 text-caption'
      : size === 'lg'
        ? 'size-12 text-body'
        : 'size-10 text-small-text';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className={`${sizeCls} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`${sizeCls} flex shrink-0 items-center justify-center rounded-full bg-brand-primary font-extrabold text-brand-black`}
    >
      {initials || '?'}
    </span>
  );
}
