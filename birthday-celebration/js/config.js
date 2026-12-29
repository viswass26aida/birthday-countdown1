/* ==========================================================================
   BIRTHDAY CELEBRATION — DEFAULT CONFIGURATION & STARTER CONTENT
   ========================================================================== */

window.BirthdayApp = window.BirthdayApp || {};

window.BirthdayApp.THEME_PRESETS = {
  "cosmic-rose": {
    id: "cosmic-rose",
    name: "Cosmic Rose",
    bg: "#07040f",
    deep: "#130926",
    fog: "#120824",
    primary: "#f6c97a",
    secondary: "#ff5f9e",
    tertiary: "#9e74ff",
    star: "#fff5e6",
    swatchNames: ["Void", "Champagne", "Rose", "Violet"]
  },
  "aurora-borealis": {
    id: "aurora-borealis",
    name: "Aurora Borealis",
    bg: "#030912",
    deep: "#071b26",
    fog: "#071a24",
    primary: "#3df2d0",
    secondary: "#8a7dff",
    tertiary: "#7bd6ff",
    star: "#e6fbff",
    swatchNames: ["Abyss", "Glacier", "Aurora", "Starlight"]
  },
  "solar-champagne": {
    id: "solar-champagne",
    name: "Solar Champagne",
    bg: "#0d0704",
    deep: "#201208",
    fog: "#211107",
    primary: "#ffcb61",
    secondary: "#ff7748",
    tertiary: "#ffa396",
    star: "#fff3da",
    swatchNames: ["Espresso", "Molten", "Amber", "Copper"]
  },
  "midnight-opal": {
    id: "midnight-opal",
    name: "Midnight Opal",
    bg: "#040614",
    deep: "#0e1538",
    fog: "#0d1435",
    primary: "#82aaff",
    secondary: "#ff82d9",
    tertiary: "#72f2c8",
    star: "#edf3ff",
    swatchNames: ["Indigo", "Periwinkle", "Opal", "Mint"]
  }
};

window.BirthdayApp.DEFAULT_CONFIG = {
  name: "Elena",
  age: 25,
  eyebrow: "A Midnight Gala Celebration",
  subtitle: "An evening under the constellations with champagne toasts, shared memories, rooftop music, and the people who make every chapter glow brighter.",
  eventDate: "2027-01-16T19:00",
  venue: "Celeste Rooftop Observatory",
  address: "418 Skyline Terrace, Suite 28 · Penthouse Level",
  dressCode: "Starlight Cocktail",
  secretToast: "May every quiet dream you carry find its brightest sky this year — happy birthday, Elena.",
  theme: "cosmic-rose",
  customColors: null, // { primary, secondary, bg } when overridden
  glassBlur: 20,
  universe: {
    geometry: "crown", // crown | orbital | crystals
    density: 100,
    speed: 1.0,
    glow: 100,
    comets: true,
    reducedMotion: false
  },
  audioEnabled: false,
  backdropPhoto: null
};

window.BirthdayApp.STARTER_MEMORIES = [
  {
    id: "mem-sparklers",
    src: "assets/memory-sparklers.jpg",
    title: "Sparklers Under Indigo Sky",
    date: "2026",
    category: "Celebrations",
    caption: "Tracing light trails across the garden while everyone laughed loudly enough to wake the stars.",
    likes: 28,
    isUploaded: false
  },
  {
    id: "mem-cake",
    src: "assets/memory-cake.jpg",
    title: "Midnight Velvet & Gold Leaf",
    date: "2026",
    category: "Milestones",
    caption: "Slender beeswax candles, fresh figs, and a wish whispered just before midnight struck.",
    likes: 34,
    isUploaded: false
  },
  {
    id: "mem-lounge",
    src: "assets/memory-lounge.jpg",
    title: "Late-Night Vinyl Sessions",
    date: "2025",
    category: "Adventures",
    caption: "Warm brass light, crackling records, and Polaroids scattered across the walnut table until 3 AM.",
    likes: 21,
    isUploaded: false
  },
  {
    id: "mem-confetti",
    src: "assets/memory-confetti.jpg",
    title: "Shimmering Confetti Encore",
    date: "2025",
    category: "Celebrations",
    caption: "When the last song played and rose-gold confetti drifted through every spotlight in slow motion.",
    likes: 31,
    isUploaded: false
  }
];

window.BirthdayApp.STARTER_SCHEDULE = [
  {
    id: "stop-1",
    time: "6:30 PM",
    title: "Welcome Champagne & Sky Terrace",
    desc: "Arrive at the penthouse observatory, grab a chilled welcome coupe or botanical spritz, and sign the Polaroid guest wall."
  },
  {
    id: "stop-2",
    time: "7:30 PM",
    title: "Candlelit Tasting Dinner",
    desc: "Three-course seasonal menu under warm string lights with shared mezze boards and curated table pairings."
  },
  {
    id: "stop-3",
    time: "9:00 PM",
    title: "Toasts, Cake & Wish Moment",
    desc: "Short heartfelt toasts from close friends, midnight velvet cake unveiling, and the collective candle wish."
  },
  {
    id: "stop-4",
    time: "10:00 PM",
    title: "Vinyl DJ Set & Rooftop Sparklers",
    desc: "Dance beneath the projection sky dome with golden sparkler photo moments overlooking the city."
  },
  {
    id: "stop-5",
    time: "11:30 PM",
    title: "Espresso Martinis & Keepsake Portraits",
    desc: "Wind down with late-night espresso cocktails, dessert bites, and printed strips to carry home."
  }
];

window.BirthdayApp.STARTER_WISHES = [
  {
    id: "wish-1",
    name: "Maya Lin",
    relation: "Best Friend",
    badge: "Toast",
    accent: "#f6c97a",
    message: "To the friend who turns ordinary Tuesdays into cinema — may your 25th orbit bring twice the adventure, soft mornings, and all the music you love.",
    likes: 18,
    ts: Date.now() - 1000 * 60 * 60 * 3,
    isUser: false
  },
  {
    id: "wish-2",
    name: "Daniel Vance",
    relation: "Family",
    badge: "Wish",
    accent: "#9e74ff",
    message: "Watching you build a life so full of kindness and creativity makes all of us endlessly proud. Cheers to a radiant new chapter, sis!",
    likes: 22,
    ts: Date.now() - 1000 * 60 * 60 * 8,
    isUser: false
  },
  {
    id: "wish-3",
    name: "Lucas Mercer",
    relation: "Travel Buddy",
    badge: "Memory",
    accent: "#ff5f9e",
    message: "Still laughing about getting lost on the coastal cliff road looking for that bakery — somehow every detour with you turns into the best part of the trip.",
    likes: 14,
    ts: Date.now() - 1000 * 60 * 60 * 14,
    isUser: false
  },
  {
    id: "wish-4",
    name: "Priya Nair",
    relation: "Colleague",
    badge: "Toast",
    accent: "#3df2d0",
    message: "Working alongside you is a daily reminder to stay curious and dream bigger. Wishing you bold projects and restful weekends ahead.",
    likes: 11,
    ts: Date.now() - 1000 * 60 * 60 * 24,
    isUser: false
  },
  {
    id: "wish-5",
    name: "Noah Takahashi",
    relation: "Best Friend",
    badge: "Roast",
    accent: "#ffcb61",
    message: "Happy 25th to the only person who treats a 10-minute playlist debate like a royal symphony. Never stop hosting those rooftop vinyl nights.",
    likes: 25,
    ts: Date.now() - 1000 * 60 * 60 * 32,
    isUser: false
  },
  {
    id: "wish-6",
    name: "Claire & Mateo",
    relation: "Family",
    badge: "Wish",
    accent: "#82aaff",
    message: "Sending you a sky full of warmth and gratitude from across the coast. Save us two seats near the telescope and a slice of cake!",
    likes: 16,
    ts: Date.now() - 1000 * 60 * 60 * 48,
    isUser: false
  }
];

window.BirthdayApp.PLAYLIST_TRACKS = [
  { id: "trk-1", title: "Velvet Twilight", mood: "Warm Major 7th Pad", notes: [220, 277.18, 329.63, 415.3] },
  { id: "trk-2", title: "Champagne Nebula", mood: "Luminous Lo-Fi Chimes", notes: [261.63, 329.63, 392.0, 493.88] },
  { id: "trk-3", title: "Stardust Encore", mood: "Dreamy Midnight Ninth", notes: [196.0, 246.94, 293.66, 369.99, 440.0] }
];

window.BirthdayApp.POLL_OPTIONS = [
  { id: "cake-velvet", label: "Midnight Velvet & Fig", votes: 14 },
  { id: "cake-pistachio", label: "Pistachio Rose Cream", votes: 9 },
  { id: "cake-yuzu", label: "Yuzu White Chocolate", votes: 11 },
  { id: "cake-espresso", label: "Salted Espresso Torte", votes: 7 }
];

window.BirthdayApp.CURATED_QUOTES = [
  { text: "To the friend who turns ordinary Tuesdays into cinema — may your 25th year sparkle twice as bright as your laugh.", author: "Maya Lin, Best Friend" },
  { text: "Every memory in this room has your fingerprints on it: warm light, loud playlists, and zero fear of the next horizon.", author: "Lucas Mercer, Travel Buddy" },
  { text: "You walk into a room like the lights just dimmed for the best part of the evening. Keep shining.", author: "Noah Takahashi, Best Friend" },
  { text: "Here is to bold leaps, soft landings, and late-night conversations that last until the skyline turns pink.", author: "Daniel Vance, Family" }
];
