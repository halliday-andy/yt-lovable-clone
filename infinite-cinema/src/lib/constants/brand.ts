/**
 * Haiya.ai Brand Constants
 *
 * Branding, colors, and design tokens for Haiya.ai
 */

export const BRAND = {
  name: 'Haiya',
  fullName: 'Haiya.ai',
  tagline: 'Hello, at scale.',
  description: 'AI-powered email personalization that turns prospect lists into personal conversations.',
} as const;

export const COLORS = {
  primary: {
    50: '#E8F5E9',
    100: '#C8E6C9',
    200: '#A5D6A7',
    300: '#81C784',
    400: '#66BB6A',
    500: '#4CAF50',  // Main green
    600: '#43A047',
    700: '#388E3C',
    800: '#2E7D32',
    900: '#1B5E20',
  },
  accent: {
    50: '#F1F8E9',
    100: '#DCEDC8',
    200: '#C5E1A5',
    300: '#AED581',
    400: '#9CCC65',
    500: '#8BC34A',  // Light green
    600: '#7CB342',
    700: '#689F38',
    800: '#558B2F',
    900: '#33691E',
  },
  neutral: {
    50: '#FAFAFA',
    100: '#F5F5F5',
    200: '#EEEEEE',
    300: '#E0E0E0',
    400: '#BDBDBD',
    500: '#9E9E9E',
    600: '#757575',
    700: '#616161',
    800: '#424242',
    900: '#212121',
  },
} as const;

export const GRADIENTS = {
  primary: 'linear-gradient(135deg, #43A047 0%, #7CB342 100%)',
  hero: 'linear-gradient(135deg, #E8F5E9 0%, #C8E6C9 100%)',
  accent: 'linear-gradient(135deg, #66BB6A 0%, #9CCC65 100%)',
} as const;

export const ASSETS = {
  logo: {
    hand: '/logos/haiya-hand.png',
    text: '/logos/haiya-text.png',
    full: '/logos/haiya-full.png',
  },
} as const;

export const SOCIAL = {
  twitter: '',
  linkedin: '',
  email: 'hello@haiya.ai',
} as const;

export const FEATURES = {
  headline: 'Turn Prospect Data Into Personal Conversations',
  subheadline: 'One-to-one personalization at scale, powered by AI. Haiya.ai turns prospect lists into personal conversations in minutes—deeply researched, naturally written, ready to send.',
  stats: [
    { value: '2x', label: 'Reply Rate' },
    { value: '<2min', label: 'Per Lead' },
    { value: '70%+', label: 'Approval Rate' },
  ],
  core: [
    {
      title: 'Multi-Source Lead Imports',
      description: 'Connect Clay, Zoominfo, Apollo, and Crunchbase. Import and manage leads from a unified interface.',
      icon: 'database',
    },
    {
      title: 'AI Research Engine',
      description: 'Deep prospect research on job titles, industries, company context, and pain points—automatically.',
      icon: 'sparkles',
    },
    {
      title: 'Personalized Email Generation',
      description: 'Map pain points to your value props. Generate subject lines, body, and CTAs in seconds.',
      icon: 'mail',
    },
    {
      title: 'Analytics & Tracking',
      description: 'Track emails generated, sent, replies, and clicks. Individual and team-level insights.',
      icon: 'chart',
    },
    {
      title: 'Quick vs Deep Mode',
      description: 'Choose your personalization depth. Quick for speed. Deep for maximum relevance.',
      icon: 'zap',
    },
    {
      title: 'Knowledge Document System',
      description: 'Your company brain. Auto-scrape websites, upload PDFs, and keep messaging up-to-date.',
      icon: 'book',
    },
  ],
} as const;
