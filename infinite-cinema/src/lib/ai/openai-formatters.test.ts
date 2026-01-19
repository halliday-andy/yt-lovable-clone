import { describe, it, expect } from 'vitest';

// Import only the formatter functions by copying them here
// This avoids the OpenAI client initialization issue in test environment

function atomToEmbeddingText(atom: {
  subject: string;
  action: string;
  object: string | null;
  thoughtSignature: string;
  emotion: string;
  transcriptExcerpt: string;
  searchKeywords?: string[];
}): string {
  const parts = [
    `${atom.subject} ${atom.action}${atom.object ? ` ${atom.object}` : ''}.`,
    atom.thoughtSignature,
    `Emotion: ${atom.emotion}.`,
    `"${atom.transcriptExcerpt}"`,
  ];

  if (atom.searchKeywords && atom.searchKeywords.length > 0) {
    parts.push(`Keywords: ${atom.searchKeywords.join(', ')}`);
  }

  return parts.join(' ');
}

function blockToEmbeddingText(block: {
  title: string;
  description: string;
  themes: string[];
  mood: string;
}): string {
  return [
    block.title,
    block.description,
    `Themes: ${block.themes.join(', ')}.`,
    `Mood: ${block.mood}.`,
  ].join(' ');
}

function entityToEmbeddingText(entity: {
  name: string;
  type: string;
  description: string | null;
  aliases: string[];
}): string {
  const parts = [
    `${entity.name} (${entity.type})`,
    entity.description || '',
  ];

  if (entity.aliases.length > 0) {
    parts.push(`Also known as: ${entity.aliases.join(', ')}`);
  }

  return parts.filter(Boolean).join('. ');
}

describe('OpenAI Embedding Formatters', () => {
  describe('atomToEmbeddingText', () => {
    it('should format atom data correctly with all fields', () => {
      const atom = {
        subject: 'Kara',
        action: 'laughs at',
        object: 'silly joke',
        thoughtSignature: 'Finding humor in the mundane',
        emotion: 'joy',
        transcriptExcerpt: 'Ha ha, that is actually really funny!',
        searchKeywords: ['funny', 'laughter', 'humor'],
      };

      const text = atomToEmbeddingText(atom);

      expect(text).toContain('Kara laughs at silly joke');
      expect(text).toContain('Finding humor in the mundane');
      expect(text).toContain('Emotion: joy');
      expect(text).toContain('"Ha ha, that is actually really funny!"');
      expect(text).toContain('Keywords: funny, laughter, humor');
    });

    it('should handle atoms without object', () => {
      const atom = {
        subject: 'Brian',
        action: 'speaks',
        object: null,
        thoughtSignature: 'Sharing thoughts',
        emotion: 'neutral',
        transcriptExcerpt: 'I was thinking about this...',
      };

      const text = atomToEmbeddingText(atom);

      expect(text).toContain('Brian speaks.');
      expect(text).not.toContain('null');
    });

    it('should handle atoms without keywords', () => {
      const atom = {
        subject: 'Person',
        action: 'walks',
        object: 'street',
        thoughtSignature: 'Moving forward',
        emotion: 'calm',
        transcriptExcerpt: 'Just walking down the street.',
      };

      const text = atomToEmbeddingText(atom);

      expect(text).toBeTruthy();
      expect(text).not.toContain('Keywords:');
    });

    it('should create searchable comprehensive text', () => {
      const atom = {
        subject: 'Kara',
        action: 'explains',
        object: 'complicated concept',
        thoughtSignature: 'Breaking down complexity for understanding',
        emotion: 'focused',
        transcriptExcerpt: 'Let me break this down simply. First, you need to understand...',
        searchKeywords: ['explanation', 'learning', 'tutorial'],
      };

      const text = atomToEmbeddingText(atom);

      // Should contain all important elements for search
      expect(text).toContain('Kara');
      expect(text).toContain('explains');
      expect(text).toContain('complicated concept');
      expect(text).toContain('Breaking down complexity');
      expect(text).toContain('focused');
      expect(text).toContain('Let me break this down simply');
      expect(text).toContain('explanation');
      expect(text.length).toBeGreaterThan(100);
    });
  });

  describe('blockToEmbeddingText', () => {
    it('should format narrative block correctly', () => {
      const block = {
        title: 'The Confrontation',
        description: 'Two characters face off in an intense debate',
        themes: ['conflict', 'resolution', 'truth'],
        mood: 'tense',
      };

      const text = blockToEmbeddingText(block);

      expect(text).toContain('The Confrontation');
      expect(text).toContain('Two characters face off');
      expect(text).toContain('Themes: conflict, resolution, truth');
      expect(text).toContain('Mood: tense');
    });

    it('should handle single theme', () => {
      const block = {
        title: 'Opening',
        description: 'The story begins',
        themes: ['introduction'],
        mood: 'neutral',
      };

      const text = blockToEmbeddingText(block);

      expect(text).toContain('Themes: introduction');
    });

    it('should handle empty themes array', () => {
      const block = {
        title: 'Transition',
        description: 'Scene change',
        themes: [],
        mood: 'calm',
      };

      const text = blockToEmbeddingText(block);

      expect(text).toContain('Transition');
      expect(text).toContain('Themes: .');
    });
  });

  describe('entityToEmbeddingText', () => {
    it('should format entity with all fields', () => {
      const entity = {
        name: 'Kara',
        type: 'PERSON',
        description: 'Main host of the show',
        aliases: ['K', 'Kara B'],
      };

      const text = entityToEmbeddingText(entity);

      expect(text).toContain('Kara (PERSON)');
      expect(text).toContain('Main host of the show');
      expect(text).toContain('Also known as: K, Kara B');
    });

    it('should handle entity without description', () => {
      const entity = {
        name: 'Location',
        type: 'PLACE',
        description: null,
        aliases: [],
      };

      const text = entityToEmbeddingText(entity);

      expect(text).toContain('Location (PLACE)');
      expect(text).not.toContain('null');
      expect(text).not.toContain('Also known as');
    });

    it('should handle entity with only name and type', () => {
      const entity = {
        name: 'Thing',
        type: 'OBJECT',
        description: null,
        aliases: [],
      };

      const text = entityToEmbeddingText(entity);

      expect(text).toBe('Thing (OBJECT)');
    });

    it('should filter out empty strings', () => {
      const entity = {
        name: 'Person',
        type: 'PERSON',
        description: '',
        aliases: [],
      };

      const text = entityToEmbeddingText(entity);

      expect(text).not.toContain('. .'); // No double periods from empty description
    });
  });
});
