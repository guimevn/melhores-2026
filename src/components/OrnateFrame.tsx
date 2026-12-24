import type { ReactNode } from 'react';

interface OrnateFrameProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
}

export function StarFour({ size = 10, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4L12 0Z" />
    </svg>
  );
}

export function OrnateFrame({ children, className = '', innerClassName = '' }: OrnateFrameProps) {
  return (
    <div className={`ornate-frame ${className}`}>
      <span className="ornate-corner tl" />
      <span className="ornate-corner tr" />
      <span className="ornate-corner bl" />
      <span className="ornate-corner br" />
      <div className={`ornate-frame-inner ${innerClassName}`}>{children}</div>
    </div>
  );
}
