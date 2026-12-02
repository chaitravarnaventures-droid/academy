/**
 * Planned curriculum — the single source for the database seed (scripts/build-seed.ts)
 * and the public catalog's offline fallback. These are PLANNED outlines: no lesson
 * here is recorded or published. Prices are proposed values in paise (INR minor units).
 */
export interface PlannedModule { title: string; lessons: string[] }
export interface PlannedCourse {
  slug: string;
  code: string;
  title: string;
  audience: string;
  hours: string;
  pricePaise: number;
  outcome: string;
  summary: string;
  modules: PlannedModule[];
}

export const CURRICULUM: PlannedCourse[] = [
  {
    slug: "ai-film-foundations",
    code: "01",
    title: "AI Film Foundations",
    audience: "Complete beginners",
    hours: "3–4 hours",
    pricePaise: 149900,
    outcome: "Produce a complete 30-second cinematic AI film.",
    summary: "The filmmaker's grounding in generative cinema: shot language, light, character and world design, image-to-video, and finishing your first short.",
    modules: [
      { title: "Introduction to Generative Cinema", lessons: ["What is generative cinema?", "The filmmaker's mindset", "Understanding the AI production pipeline", "Selecting the right tools"] },
      { title: "Visual Fundamentals", lessons: ["Shot sizes and visual meaning", "Camera angles and perspective", "Focal length and depth of field", "Composition and visual balance"] },
      { title: "Light and Image Generation", lessons: ["Understanding cinematic lighting", "Color and visual atmosphere", "Anatomy of a professional prompt", "Generating and refining a cinematic image"] },
      { title: "Character and World Design", lessons: ["Creating original characters", "Building character reference sheets", "Designing consistent environments", "Costume, props and continuity"] },
      { title: "Generative Video", lessons: ["Image-to-video fundamentals", "Directing camera movement", "Creating realistic performance", "Identifying and repairing failed generations"] },
      { title: "Your First Film", lessons: ["Breaking a story into shots", "Editing and visual continuity", "Sound design and finishing", "Final 30-second film project"] },
    ],
  },
  {
    slug: "ai-visual-storytelling",
    code: "02",
    title: "AI Visual Storytelling",
    audience: "Intermediate creators",
    hours: "5–6 hours",
    pricePaise: 299900,
    outcome: "Create a coherent narrative short film.",
    summary: "From idea to edited short: narrative development, visual treatment, direction and generation with continuity, and editorial storytelling.",
    modules: [
      { title: "Narrative Development", lessons: ["Finding a compelling idea", "Theme and meaning", "Character motivation", "Conflict and stakes", "Beginning, middle and end", "Writing visual scenes", "Emotional progression", "Script refinement"] },
      { title: "Visual Development", lessons: ["Building a visual treatment", "Research and visual references", "Character anatomy and proportions", "Costume and prop continuity", "Location reference sheets", "Lighting continuity", "Color language", "Storyboarding"] },
      { title: "Direction and Generation", lessons: ["Shot planning", "Establishing geography", "The 180-degree principle", "Eyelines", "Performance direction", "Multi-shot prompting", "Maintaining character identity", "Repairing continuity errors"] },
      { title: "Editorial Storytelling", lessons: ["Selecting the strongest takes", "Editing for emotion", "Visual rhythm", "Sound perspective", "Dialogue and narration", "Color grading", "Reviewing and refining the film", "Final narrative short-film project"] },
    ],
  },
  {
    slug: "ai-filmmaking-pro",
    code: "03",
    title: "AI Filmmaking Pro",
    audience: "Professional creators and commercial filmmakers",
    hours: "8–10 hours",
    pricePaise: 599900,
    outcome: "Produce client-ready commercial and narrative work.",
    summary: "The professional pipeline: briefs and treatments, high-end image and video production, post-production to delivery spec, and running commercial work.",
    modules: [
      { title: "Professional Pre-production", lessons: ["Understanding a client brief", "Translating brand objectives into film", "Research and concept development", "Writing treatments", "Creating production budgets", "Storyboards", "Reference approvals", "Scheduling and resource planning"] },
      { title: "Advanced Image Production", lessons: ["High-end image realism", "Lens behavior", "Complex lighting setups", "Advanced character consistency", "Product reference accuracy", "Material and texture control", "Art direction", "Image quality control"] },
      { title: "Advanced Generative Video", lessons: ["Multi-cut prompting", "Precise shot timing", "Motion and physics", "Performance control", "Product motion", "Complex camera movement", "Temporal continuity", "Advanced regeneration workflows"] },
      { title: "Professional Post-production", lessons: ["Media management", "Selecting usable footage", "Editing for advertising", "Editing for narrative", "Audio cleanup", "Sound design", "Color matching", "Export and delivery specifications"] },
      { title: "Commercial Production Business", lessons: ["Estimating production cost", "Creating proposals", "Managing revisions", "Client approvals", "Rights and usage considerations", "Delivery and quality assurance", "Building a commercial portfolio", "Final commercial film project"] },
    ],
  },
  {
    slug: "the-ai-director-program",
    code: "04",
    title: "The AI Director Program",
    audience: "Advanced creators and aspiring directors",
    hours: "12–15 hours",
    pricePaise: 1299900,
    outcome: "Direct and manage an independent cinematic production.",
    summary: "Directorial voice, cinematic world-building, advanced direction, production leadership — ending with your own graduation film.",
    modules: [
      { title: "Directorial Thinking", lessons: ["Finding a directorial voice", "Translating themes into images", "Visual motifs", "Narrative structure", "Character psychology", "Directing emotion", "Building audience expectations", "Managing tension", "Creative restraint", "Developing a directorial treatment"] },
      { title: "Cinematic World-building", lessons: ["Historical research", "Cultural authenticity", "Location geography", "Production design", "Costume systems", "Prop systems", "Visual continuity", "Lighting environments", "Crowd and background design", "Building production reference libraries"] },
      { title: "Advanced Cinematic Direction", lessons: ["Scene blocking", "Camera choreography", "Screen direction", "Eyeline control", "Lens selection", "Performance across multiple shots", "Visual effects integration", "Large-scale sequence planning", "Complex continuity", "Directorial quality control"] },
      { title: "Production Leadership", lessons: ["Building a production pipeline", "Designing a shot database", "Managing generation costs", "Managing creative teams", "Tracking versions", "Approval workflows", "Managing deadlines", "Post-production supervision", "Ethical and legal responsibilities", "Final delivery management"] },
      { title: "Independent Filmmaking", lessons: ["Developing an original concept", "Writing the film", "Pre-production package", "Character and environment references", "Shot planning and generation", "Editing and restructuring", "Sound and color", "Screening and feedback", "Final corrections and presentation", "Graduation film project"] },
    ],
  },
];

export const lessonCount = (c: PlannedCourse) => c.modules.reduce((n, m) => n + m.lessons.length, 0);

export const INSTAGRAM_PLAN: string[] = [
  "What is generative cinema?", "AI tools you actually need", "Your first cinematic image", "Anatomy of a professional prompt", "Why AI images look artificial",
  "Creating realistic skin textures", "Five mistakes beginners make", "Understanding camera lenses", "Wide shots versus close-ups", "Cinematic composition",
  "Lighting with words", "Creating realistic environments", "Character reference sheets", "Maintaining character identity", "Costume consistency",
  "Image-to-video generation", "Controlling camera movement", "Creating believable movement", "Multi-shot generation", "Repairing distorted AI footage",
  "Directing emotion", "Breaking a script into shots", "Maintaining shot continuity", "Sound design", "Editing AI footage",
  "Cinematic color grading", "Authentic devotional filmmaking", "Creating an AI commercial", "Budgeting an AI film", "Completing a short film",
];
