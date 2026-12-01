import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

configure({ asyncUtilTimeout: 6000 });
window.scrollTo = () => {}; // jsdom doesn't implement it
