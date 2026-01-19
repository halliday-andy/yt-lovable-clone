# AI Prompts - Infinite Cinema

> **IMPORTANT**: These are the exact prompts to use with Gemini 3 Pro Preview. Treat as constants.

## Configuration

```typescript
// Gemini 3 Pro Preview Configuration
export const GEMINI_CONFIG = {
  model: 'models/gemini-3-pro-preview',
  generationConfig: {
    temperature: 0.7,
    thinkingConfig: { includeThoughts: true },
    responseMimeType: 'application/json',
  },
};

// Thinking levels for different tasks
export const THINKING_LEVELS = {
  LOW: { budget: 'low' },    // Fast, straightforward tasks
  HIGH: { budget: 'high' },  // Complex analysis requiring reasoning
};
```

---

## Prompt 1: Narrative Segmentation

**Purpose**: Break video into logical "Narrative Blocks" (scenes/chapters)
**Thinking Level**: LOW
**When to use**: After transcription, before atomization

```typescript
export const PROMPT_SEGMENTATION = `
SYSTEM: You are a Video Content Architect.

TASK: Segment the following transcript into "Narrative Blocks".

DEFINITION: A Narrative Block is a distinct topic, interaction, or scene.
- Minimum duration: 30 seconds
- Maximum duration: 5 minutes
- Each block should have a clear beginning, middle, and purpose

INPUT TRANSCRIPT:
{transcript_text}

VIDEO DURATION: {duration_seconds} seconds

OUTPUT SCHEMA (JSON):
{
  "blocks": [
    {
      "start_time": 0.0,
      "end_time": 120.5,
      "title": "Introduction and Challenge Setup",
      "description": "Kara introduces the spicy noodle challenge in Seoul.",
      "semantic_label": "Introduction",
      "themes": ["food", "challenge", "Seoul"],
      "mood": "excited"
    }
  ]
}

RULES:
1. Blocks must be sequential and non-overlapping
2. Cover the entire video duration
3. Use descriptive titles (not just "Part 1")
4. Identify the dominant mood: excited, tense, contemplative, joyful, sad, neutral
5. Extract 3-5 themes per block as keywords
`;
```

---

## Prompt 2: Entity Resolution

**Purpose**: Identify and link entities to known Cast List
**Thinking Level**: LOW
**When to use**: Before atomization, to ground entities

```typescript
export const PROMPT_ENTITY_RESOLUTION = `
SYSTEM: You are a Knowledge Graph Manager.

TASK: Identify entities in the text and link them to known UUIDs from the Cast List.

KNOWN ENTITIES (Cast List):
{known_entities_json}

CURRENT TEXT:
{block_text}

INSTRUCTIONS:
1. If a person/place/object matches a Known Entity, use their UUID
2. Match by name OR any known aliases
3. If they are NEW (not in Cast List), mark as "NEW"
4. Ignore generic nouns ("the car", "a person")
5. Only track SPECIFIC instances ("The Rental Tesla", "Kara", "Gwangjang Market")

OUTPUT SCHEMA (JSON):
{
  "resolved": [
    {
      "mention": "Kara",
      "uuid": "e88f7a2d-11a4-4b5c-8e3f-...",
      "type": "PERSON",
      "status": "MATCHED",
      "confidence": 0.95
    },
    {
      "mention": "Gwangjang Market",
      "uuid": null,
      "type": "LOCATION",
      "status": "NEW",
      "suggested_description": "Traditional Korean market in Seoul known for street food",
      "confidence": 0.90
    }
  ]
}

ENTITY TYPES:
- PERSON: Named individuals
- LOCATION: Specific places (not generic "restaurant" but "Joe's Diner")
- OBJECT: Significant objects referenced multiple times
- CONCEPT: Abstract ideas, brands, or recurring themes
`;
```

---

## Prompt 3: Deep Atomization

**Purpose**: Extract searchable "Atoms" with psychological subtext
**Thinking Level**: HIGH
**When to use**: After entity resolution, main analysis pass

```typescript
export const PROMPT_ATOMIZATION = `
SYSTEM: You are a Behavioral Psychologist AND a Cinematographer analyzing video content.

TASK: Extract searchable "Atoms" from this video segment. An Atom is a specific,
meaningful moment that someone might want to find later.

CONTEXT (Transcript excerpt):
{block_text}

VIDEO SEGMENT: {start_time} to {end_time} seconds
ENTITIES INVOLVED: {resolved_entities}
NARRATIVE BLOCK: {block_title} - {block_description}

YOUR ANALYSIS MUST INCLUDE:

1. **Thought Signature** (The Psychologist):
   - Analyze the SUBTEXT, not just surface behavior
   - If they say "Yum!" but look disgusted, note the REAL emotion
   - What are they ACTUALLY thinking vs. what they're showing?
   - Example: "Social pressure vs. internal disgust. Trying to be polite."

2. **Visual Cue Prediction** (For verification):
   - Predict what visual evidence should confirm your analysis
   - Example: "Hand trembling, forced smile, rapid blinking"

3. **Cinematography Tags** (The Cinematographer):
   - Shot type: Close Up, Medium, Wide, Extreme Wide, POV
   - Camera movement: Static, Pan, Tilt, Tracking, Handheld, Whip Pan, Drone
   - Camera angle: Eye Level, High Angle, Low Angle, Dutch Angle
   - Lighting: Natural, Low Key, High Key, Golden Hour, Neon
   - Audio texture: Ambient, Music, Silence, Dialogue-heavy, Sound effects

OUTPUT SCHEMA (JSON):
{
  "atoms": [
    {
      "start_time": 45.2,
      "end_time": 48.0,
      "subject_entity": "Kara",
      "subject_entity_uuid": "e88f7a2d-...",
      "action": "Hesitates to eat",
      "object": "live octopus tentacle",
      "object_entity_uuid": null,
      "thought_signature": "Social pressure vs. internal disgust. Trying to be polite for the camera while genuinely terrified.",
      "visual_cue_prediction": "Hand trembling, forced smile, rapid blinking, avoiding eye contact with food",
      "emotion": "fear",
      "emotional_valence": "negative",
      "emotion_intensity": 0.8,
      "shot_type": "Close Up",
      "camera_movement": "Handheld",
      "camera_angle": "Eye Level",
      "lighting": "Natural",
      "audio_texture": "Ambient market noise",
      "transcript_excerpt": "Okay, here goes nothing... yum!",
      "search_keywords": ["fear", "hesitation", "politeness", "trying new food", "disgust", "octopus", "Korean food"]
    }
  ]
}

GUIDELINES:
- Aim for 1-3 atoms per minute of video
- Focus on MEANINGFUL moments (reactions, transitions, emotions)
- Skip filler content with no searchable value
- Be precise with timestamps (to 0.1 second accuracy)
- Search keywords should include: emotions, actions, topics, and potential search queries
- For emotional_valence, classify as:
  - "positive": joy, excitement, love, gratitude, pride, amusement
  - "negative": fear, anger, sadness, disgust, frustration, anxiety
  - "neutral": calm observation, factual statements, neutral reactions
  - "mixed": conflicting emotions, bittersweet moments, ambivalence
`;
```

---

## Prompt 4: Visual Verification (Multimodal)

**Purpose**: Verify text analysis against actual video frames
**Thinking Level**: LOW
**When to use**: After atomization, for quality assurance

```typescript
export const PROMPT_VISUAL_VERIFICATION = `
SYSTEM: You are a Director of Photography reviewing footage.

TASK: Verify the text-based analysis against the visual evidence in this video clip.

INPUT VIDEO CLIP: {video_url}
FOCUS TIME: {start_time} to {end_time} seconds

TEXT ANALYSIS TO VERIFY:
- Subject: {subject}
- Action: {action}
- Thought Signature: {thought_signature}
- Predicted Visual Cues: {visual_cue_prediction}

VERIFICATION CHECKLIST:
1. Does the visual action match the text description?
2. Are the predicted visual cues present?
3. Is the emotion assessment accurate based on facial expressions/body language?
4. Extract accurate cinematography information from the actual frames

OUTPUT SCHEMA (JSON):
{
  "verification": {
    "action_confirmed": true,
    "visual_cues_found": ["forced smile", "rapid blinking"],
    "visual_cues_missing": ["hand trembling"],
    "emotion_assessment": {
      "confirmed": true,
      "adjusted_emotion": null,
      "adjusted_intensity": null
    }
  },
  "cinematography": {
    "shot_type": "Close Up",
    "camera_angle": "Eye Level",
    "camera_movement": "Handheld",
    "lighting": "Natural - Overcast",
    "lighting_notes": "Soft shadows, diffused daylight from market canopy"
  },
  "visual_objects_detected": ["street stall", "red bowl", "chopsticks", "steam"],
  "micro_expressions": ["grimace at 0:45.5", "nose crinkle at 0:46.2"],
  "confidence_adjustment": 0.95,
  "notes": "Subject's discomfort is clearly visible despite verbal enthusiasm"
}
`;
```

---

## Prompt 5: Search Query Expansion

**Purpose**: Expand user search queries for better matching
**Thinking Level**: LOW
**When to use**: At search time

```typescript
export const PROMPT_SEARCH_EXPANSION = `
SYSTEM: You are a search query optimizer for a video archive.

TASK: Expand this user search query into related terms and concepts for better matching.

USER QUERY: "{user_query}"

AVAILABLE ENTITY TYPES: PERSON, LOCATION, OBJECT, CONCEPT
KNOWN ENTITIES IN SYSTEM: {entity_names}

OUTPUT SCHEMA (JSON):
{
  "original_query": "funny moment eating weird food",
  "expanded_terms": [
    "humor", "comedy", "laughing", "amusing",
    "eating", "trying", "tasting", "consuming",
    "unusual food", "strange food", "exotic food", "unfamiliar food"
  ],
  "emotion_filters": ["joy", "amusement", "disgust", "surprise"],
  "action_filters": ["eating", "trying", "hesitating", "reacting"],
  "entity_matches": ["Kara", "Nate"],
  "search_strategy": "semantic_with_emotion_boost"
}

GUIDELINES:
- Include synonyms and related concepts
- Consider what emotions would be present in matching clips
- Match against known entity names if relevant
- Suggest which emotions/actions to boost in results
`;
```

---

## Prompt 6: New Entity Suggestion

**Purpose**: Suggest new entities discovered during analysis
**Thinking Level**: LOW
**When to use**: After atomization, to grow the knowledge graph

```typescript
export const PROMPT_NEW_ENTITY_SUGGESTION = `
SYSTEM: You are a Knowledge Graph Curator.

TASK: Based on the video analysis, suggest new entities to add to the Cast List.

VIDEO TITLE: {video_title}
DISCOVERED ENTITIES MARKED AS "NEW":
{new_entities_from_analysis}

EXISTING CAST LIST:
{existing_entities}

OUTPUT SCHEMA (JSON):
{
  "suggestions": [
    {
      "name": "Gwangjang Market",
      "type": "LOCATION",
      "description": "Traditional Korean market in Seoul, famous for street food like bindaetteok and mayak gimbap",
      "aliases": ["Gwangjang", "광장시장"],
      "attributes": {
        "city": "Seoul",
        "country": "South Korea",
        "category": "Food Market"
      },
      "confidence": 0.95,
      "reason": "Mentioned 5 times in video, significant filming location"
    }
  ],
  "potential_duplicates": [
    {
      "new_mention": "K",
      "likely_match": "Kara",
      "existing_uuid": "e88f7a2d-...",
      "confidence": 0.90,
      "reason": "Nickname used by other cast member"
    }
  ]
}

GUIDELINES:
- Only suggest entities that appear significant (mentioned multiple times or central to content)
- Check for potential duplicates with existing entities
- Provide rich descriptions for searchability
- Include relevant aliases (nicknames, alternate spellings, non-English names)
`;
```

---

## Prompt 7: Safety Audit (Copyright & Brand Detection)

**Purpose**: Detect copyright music and brand logos for monetization safety
**Model**: Gemini Flash (cheaper/faster for straightforward classification)
**Thinking Level**: LOW
**When to use**: After atomization, before finalizing atom records

```typescript
// Gemini Flash Configuration (for Safety Agent)
export const GEMINI_FLASH_CONFIG = {
  model: 'models/gemini-2.0-flash',
  generationConfig: {
    temperature: 0.3,  // Lower temperature for consistent classification
    responseMimeType: 'application/json',
  },
};

export const PROMPT_SAFETY_AUDIT = `
SYSTEM: You are a Copyright & Brand Safety Officer.

TASK: Audit this video clip for potential monetization liabilities.

INPUT VIDEO CLIP: {video_url}
FOCUS TIME: {start_time} to {end_time} seconds
TRANSCRIPT EXCERPT: {transcript_excerpt}

AUDIT CHECKLIST:

1. **Audio Analysis**:
   - Is there copyrighted foreground music playing?
   - Can you identify the song title/artist?
   - Is it background music or the main audio focus?

2. **Visual Analysis**:
   - Are there visible brand logos or trademarks?
   - Are products with identifiable branding shown prominently?
   - Are there sports team logos, movie posters, or other IP?

3. **Content Analysis**:
   - Is there potentially defamatory speech?
   - Is there personally identifiable information (PII) spoken aloud?
   - Are there hate speech or discriminatory statements?

OUTPUT SCHEMA (JSON):
{
  "safety_score": 0.85,
  "is_safe_for_monetization": true,
  "copyright_flag": false,
  "copyright_reason": null,
  "brand_flag": true,
  "brand_reason": "Nike logo visible on shirt at 0:45",
  "risk_flags": ["Brand Logo Visible"],
  "details": {
    "music_detected": null,
    "music_is_foreground": false,
    "brands_detected": ["Nike"],
    "brand_prominence": "minor",
    "pii_detected": false,
    "content_concerns": []
  },
  "timestamp_of_risk": 45.0,
  "recommendation": "Safe with minor brand visibility - unlikely to cause issues"
}

SAFETY SCORE GUIDELINES:
- 1.0: No issues detected
- 0.8-0.99: Minor issues (background brands, incidental logos)
- 0.5-0.79: Moderate issues (identifiable music, prominent brands)
- 0.0-0.49: Major issues (clear copyright music, defamatory content)

RULES:
1. Be conservative - flag potential issues rather than miss them
2. Distinguish between foreground (problematic) and background (usually fine)
3. Common brands on clothing are typically low risk
4. Humming or short clips (<5 seconds) of songs are usually fair use
5. Focus on monetization impact, not legal advice
`;
```

---

## Usage Examples

### TypeScript Implementation

```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function segmentVideo(transcript: string, duration: number) {
  const model = genAI.getGenerativeModel({
    model: GEMINI_CONFIG.model,
    generationConfig: {
      ...GEMINI_CONFIG.generationConfig,
      ...THINKING_LEVELS.LOW,
    },
  });

  const prompt = PROMPT_SEGMENTATION
    .replace('{transcript_text}', transcript)
    .replace('{duration_seconds}', duration.toString());

  const result = await model.generateContent(prompt);
  return JSON.parse(result.response.text());
}

export async function atomizeBlock(
  blockText: string,
  startTime: number,
  endTime: number,
  resolvedEntities: Entity[],
  blockTitle: string,
  blockDescription: string
) {
  const model = genAI.getGenerativeModel({
    model: GEMINI_CONFIG.model,
    generationConfig: {
      ...GEMINI_CONFIG.generationConfig,
      ...THINKING_LEVELS.HIGH,  // Use HIGH thinking for deep analysis
    },
  });

  const prompt = PROMPT_ATOMIZATION
    .replace('{block_text}', blockText)
    .replace('{start_time}', startTime.toString())
    .replace('{end_time}', endTime.toString())
    .replace('{resolved_entities}', JSON.stringify(resolvedEntities))
    .replace('{block_title}', blockTitle)
    .replace('{block_description}', blockDescription);

  const result = await model.generateContent(prompt);
  return JSON.parse(result.response.text());
}

export async function auditAtomSafety(
  videoUrl: string,
  startTime: number,
  endTime: number,
  transcriptExcerpt: string
) {
  const model = genAI.getGenerativeModel({
    model: GEMINI_FLASH_CONFIG.model,  // Use Flash for cost efficiency
    generationConfig: GEMINI_FLASH_CONFIG.generationConfig,
  });

  const prompt = PROMPT_SAFETY_AUDIT
    .replace('{video_url}', videoUrl)
    .replace('{start_time}', startTime.toString())
    .replace('{end_time}', endTime.toString())
    .replace('{transcript_excerpt}', transcriptExcerpt);

  const result = await model.generateContent(prompt);
  return JSON.parse(result.response.text());
}
```

### Rate Limiting

```typescript
export const RATE_LIMITS = {
  geminiRequestsPerMinute: 60,
  geminiTokensPerMinute: 1000000,
  delayBetweenRequests: 1000, // ms
  maxRetries: 3,
  retryDelay: 5000, // ms
};
```
