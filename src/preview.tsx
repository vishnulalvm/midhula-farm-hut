// Entry point for the framework-free static preview (npm run preview:static).
import { createRoot } from 'react-dom/client';
import Experience from '@/components/Experience';

createRoot(document.getElementById('root')!).render(<Experience />);
