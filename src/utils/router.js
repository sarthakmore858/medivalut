import { useEffect, useState } from 'react';

export function pathToHash(path) {
  return path.replace(/^\//, '').replace(/\//g, '--');
}

export function hashToPath(hash) {
  const cleaned = hash.replace(/^#/, '').split('?')[0].replace(/--/g, '/');
  return cleaned ? `/${cleaned}` : '/overview';
}

export function navigate(path) {
  window.location.hash = pathToHash(path);
}

export function useHashRoute() {
  const readRoute = () => (window.location.hash.replace(/^#/, '') ? hashToPath(window.location.hash) : '/overview');
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}
