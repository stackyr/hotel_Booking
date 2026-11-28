import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export default function SmoothScroll() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}
