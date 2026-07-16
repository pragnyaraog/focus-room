export const user = {
  name: "Aarav Mehta",
  firstName: "Aarav",
  email: "aarav@focusroom.ai",
  initials: "AM",
  avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=128&q=80",
  streak: 12,
  productivityScore: 87,
  focusScore: 92,
};

export const quickActions = [
  {
    id: "join-room",
    title: "Join Study Room",
    description: "Jump into an active session with peers",
    icon: "Video",
    href: "/study-rooms",
  },
  {
    id: "create-room",
    title: "Create Room",
    description: "Spin up a private focused workspace",
    icon: "Plus",
    href: "/study-rooms/new",
  },
  {
    id: "find-partner",
    title: "Find Study Partner",
    description: "Get matched by subject and level",
    icon: "Users",
    href: "/ai-matching",
  },
  {
    id: "ask-ai",
    title: "Ask AI",
    description: "Resolve doubts from your notes",
    icon: "Sparkles",
    href: "/doubt-solver",
  },
  {
    id: "upload-notes",
    title: "Upload Notes",
    description: "Add material for the AI to ground on",
    icon: "Upload",
    href: "/notes",
  },
  {
    id: "view-analytics",
    title: "View Analytics",
    description: "Track hours, streaks and focus",
    icon: "BarChart3",
    href: "/analytics",
  },
];

export const studySubjects = [
  {
    id: 1,
    name: "Rotational Mechanics",
    progress: 75,
    lastStudied: "2 hours ago",
    estimatedCompletion: "3 days",
    difficulty: "Hard",
  },
  {
    id: 2,
    name: "Organic Chemistry",
    progress: 42,
    lastStudied: "5 hours ago",
    estimatedCompletion: "8 days",
    difficulty: "Medium",
  },
  {
    id: 3,
    name: "Linear Algebra",
    progress: 90,
    lastStudied: "Yesterday",
    estimatedCompletion: "1 day",
    difficulty: "Easy",
  },
  {
    id: 4,
    name: "Thermodynamics",
    progress: 18,
    lastStudied: "3 days ago",
    estimatedCompletion: "14 days",
    difficulty: "Hard",
  },
  {
    id: 5,
    name: "Data Structures",
    progress: 61,
    lastStudied: "4 days ago",
    estimatedCompletion: "6 days",
    difficulty: "Medium",
  },
];

export const upcomingSessions = [
  {
    id: 1,
    time: "14:00",
    endTime: "15:30",
    roomName: "Advanced Mechanics Grind",
    subject: "Physics",
    participants: 6,
    live: true,
  },
  {
    id: 2,
    time: "16:30",
    endTime: "18:00",
    roomName: "Organic Chem Problem Set",
    subject: "Chemistry",
    participants: 4,
    live: false,
  },
  {
    id: 3,
    time: "20:00",
    endTime: "21:00",
    roomName: "Linear Algebra Office Hours",
    subject: "Mathematics",
    participants: 9,
    live: false,
  },
];

export const recentRooms = [
  {
    id: 1,
    name: "Late Night Calculus",
    subject: "Mathematics",
    members: 12,
    lastActive: "1h ago",
    active: true,
  },
  {
    id: 2,
    name: "ML Paper Reading",
    subject: "Computer Science",
    members: 8,
    lastActive: "3h ago",
    active: true,
  },
  {
    id: 3,
    name: "Biology Cram Session",
    subject: "Biology",
    members: 5,
    lastActive: "Yesterday",
    active: false,
  },
  {
    id: 4,
    name: "History Essay Cohort",
    subject: "Humanities",
    members: 7,
    lastActive: "2d ago",
    active: false,
  },
];

export const recentNotes = [
  {
    id: 1,
    title: "Rotational Dynamics — Cheat Sheet",
    subject: "Physics",
    edited: "12 min ago",
    type: "PDF",
  },
  {
    id: 2,
    title: "Reaction Mechanisms Overview",
    subject: "Chemistry",
    edited: "1 hour ago",
    type: "Doc",
  },
  {
    id: 3,
    title: "Eigenvalues & Eigenvectors",
    subject: "Mathematics",
    edited: "Yesterday",
    type: "Note",
  },
  {
    id: 4,
    title: "Thermo Cycle Worked Examples",
    subject: "Physics",
    edited: "2 days ago",
    type: "PDF",
  },
];

export const analyticsStats = [
  {
    id: "hours",
    label: "Hours Studied",
    value: "34.5",
    unit: "h",
    delta: "+12%",
    trend: "up",
    icon: "Clock",
  },
  {
    id: "streak",
    label: "Current Streak",
    value: "12",
    unit: "days",
    delta: "+3",
    trend: "up",
    icon: "Flame",
  },
  {
    id: "weekly-goal",
    label: "Weekly Goal",
    value: "82",
    unit: "%",
    delta: "+5%",
    trend: "up",
    icon: "Target",
  },
  {
    id: "focus",
    label: "Focus Score",
    value: "92",
    unit: "/100",
    delta: "+4",
    trend: "up",
    icon: "Focus",
  },
  {
    id: "sessions",
    label: "Sessions Completed",
    value: "48",
    unit: "",
    delta: "+9",
    trend: "up",
    icon: "CheckCircle2",
  },
  {
    id: "avg-session",
    label: "Avg Session Time",
    value: "52",
    unit: "min",
    delta: "-3%",
    trend: "down",
    icon: "Timer",
  },
];

export const weeklyProgress = {
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  hours: [4.5, 6.0, 3.2, 5.8, 7.1, 2.4, 5.5],
  goal: 6,
};

export const heatmapData = [
  [1, 3, 2, 0, 4, 2, 1, 3, 2, 0, 1, 4, 3, 2, 1, 0, 2, 3, 4, 1, 2, 0, 3, 2, 1, 4, 3, 2, 1, 0, 2, 3, 4, 1, 2, 3, 0, 1, 2, 4, 3, 2, 1, 0, 3, 2, 4, 1, 2],
];

export const subjectDistribution = [
  { id: 1, name: "Physics", percent: 34, hours: 11.7 },
  { id: 2, name: "Chemistry", percent: 22, hours: 7.6 },
  { id: 3, name: "Mathematics", percent: 26, hours: 9.0 },
  { id: 4, name: "Computer Science", percent: 12, hours: 4.1 },
  { id: 5, name: "Biology", percent: 6, hours: 2.1 },
];

export const aiCoach = {
  todaysGoal: "Finish 2 chapters of Rotational Mechanics before 21:00.",
  suggestions: [
    {
      id: 1,
      text: "Your retention drops after 45 minutes. Switch to a 25-minute Pomodoro block for Thermodynamics.",
      tag: "Focus",
    },
    {
      id: 2,
      text: "You have 3 unresolved doubts in Organic Chemistry — review them before Friday's group session.",
      tag: "Revision",
    },
    {
      id: 3,
      text: "Amit scheduled a room on Linear Algebra. You share 80% subject alignment.",
      tag: "Match",
    },
  ],
  weakSubjects: [
    { id: 1, name: "Thermodynamics", score: 38 },
    { id: 2, name: "Organic Chemistry", score: 52 },
    { id: 3, name: "Calculus II", score: 61 },
  ],
  recommendedRooms: [
    { id: 1, name: "Thermo Crash Course", members: 14, alignment: 88 },
    { id: 2, name: "OCNaming Practice", members: 9, alignment: 76 },
  ],
  upcomingRevision: [
    { id: 1, topic: "Entropy & Second Law", due: "Tomorrow", priority: "high" },
    { id: 2, topic: "SN1 vs SN2 Mechanisms", due: "in 3 days", priority: "medium" },
  ],
  tips: [
    "Block 9–11am for deep work — your focus peaks then.",
    "Teach back Linear Algebra to lock retention.",
  ],
};

export const activityTimeline = [
  {
    id: 1,
    type: "room",
    title: "Joined room",
    detail: "Late Night Calculus",
    time: "1h ago",
  },
  {
    id: 2,
    type: "session",
    title: "Completed session",
    detail: "Rotational Mechanics · 52 min",
    time: "3h ago",
  },
  {
    id: 3,
    type: "notes",
    title: "Uploaded notes",
    detail: "Rotational Dynamics — Cheat Sheet",
    time: "5h ago",
  },
  {
    id: 4,
    type: "ai",
    title: "AI summary generated",
    detail: "Thermodynamics Chapter 4",
    time: "Yesterday",
  },
  {
    id: 5,
    type: "match",
    title: "Matched with partner",
    detail: "Priya · Linear Algebra",
    time: "Yesterday",
  },
];

export const notifications = [
  { id: 1, title: "Amit invited you to a study room", time: "10m", unread: true },
  { id: 2, title: "Your weekly goal is 82% complete", time: "2h", unread: true },
  { id: 3, title: "AI generated a summary for Thermodynamics", time: "1d", unread: false },
];

export const navItems = [
  { name: "Dashboard", icon: "LayoutDashboard", href: "/dashboard" },
  { name: "Study Rooms", icon: "Video", href: "/study-rooms" },
  { name: "AI Matching", icon: "Users", href: "/ai-matching" },
  { name: "Doubt Solver", icon: "Sparkles", href: "/doubt-solver" },
  { name: "Notes", icon: "FileText", href: "/notes" },
  { name: "Analytics", icon: "BarChart3", href: "/analytics" },
  { name: "Calendar", icon: "Calendar", href: "/calendar" },
  { name: "Notifications", icon: "Bell", href: "/notifications" },
  { name: "Profile", icon: "User", href: "/profile" },
  { name: "Settings", icon: "Settings", href: "/settings" },
];
