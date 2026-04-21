import { useLocation } from 'react-router-dom';

export default function useBasePath() {
  const { pathname } = useLocation();
  const isEmbed = pathname.startsWith('/embed');
  return {
    isEmbed,
    buildPath: (projectId, subPath) =>
      isEmbed ? `/embed/${projectId}${subPath}` : `/projects/${projectId}${subPath}`,
  };
}
