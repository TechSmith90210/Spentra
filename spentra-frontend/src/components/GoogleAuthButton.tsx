'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { GoogleLogin } from '@react-oauth/google';

type Props = Pick<ComponentProps<typeof GoogleLogin>, 'onSuccess' | 'onError' | 'text'>;

export default function GoogleAuthButton(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.min(400, Math.floor(entry.contentRect.width))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div ref={container} className="flex min-h-10 w-full justify-center">
    {width > 0 && <GoogleLogin {...props} width={String(width)} theme="outline" shape="pill" size="large" />}
  </div>;
}
