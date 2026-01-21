/**
 * Haiya.ai Brand Constants
 *
 * Branding, colors, and design tokens for Haiya.ai
 */

export const BRAND = {
  name: 'Haiya',
  fullName: 'Haiya.ai',
  tagline: 'Your video library, instantly searchable.',
  description: 'AI-powered video intelligence that transforms hours of footage into searchable moments. Find any scene, emotion, or subject in seconds.',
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
  headline: 'Find Any Moment in Your Video Library',
  subheadline: 'Search hundreds of hours of video using natural language. "Find a funny moment where someone eats weird food" — and get results in seconds.',
  stats: [
    { value: '10x', label: 'Faster Search' },
    { value: '<500ms', label: 'Search Speed' },
    { value: '85%+', label: 'Accuracy' },
  ],
  core: [
    {
      title: 'Bulk Video Upload',
      description: 'Upload dozens of videos at once with YouTube metadata. Process entire archives in one session.',
      icon: 'upload',
    },
    {
      title: 'AI-Powered Transcription',
      description: 'Automatic speech recognition with speaker identification. Every word becomes searchable.',
      icon: 'mic',
    },
    {
      title: 'Emotion & Context Analysis',
      description: 'AI understands mood, tone, and subtext. Search for "tense moment" or "celebration" and find the right clips.',
      icon: 'brain',
    },
    {
      title: 'Entity Recognition',
      description: 'Define your cast of people, places, and concepts. AI tracks who appears where across all videos.',
      icon: 'users',
    },
    {
      title: 'Semantic Search',
      description: 'Natural language queries understand intent. No more scrubbing through hours of footage.',
      icon: 'search',
    },
    {
      title: 'Master Quality Exports',
      description: 'AI processes efficient proxies, but exports use your original high-res files for professional results.',
      icon: 'download',
    },
  ],
} as const;
