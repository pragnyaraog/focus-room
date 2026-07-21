import { Users, Sparkles, Clock, AlertTriangle, MessageCircle, FileText } from 'lucide-react';

export const MOCK_NOTIFICATIONS = [
  {
    id: 'n1',
    category: 'invites',
    icon: Users,
    iconColor: '#22C55E',
    title: 'Priya Sharma accepted your study invite',
    body: 'She joined your Rotational Mechanics room.',
    time: '2m ago',
    unread: true,
    action: { type: 'view_room', label: 'Go to Room' }
  },
  {
    id: 'n2',
    category: 'ai',
    icon: Sparkles,
    iconColor: '#8B5CF6',
    title: 'AI Coach: Review Thermodynamics before Friday',
    body: 'Based on your quiz history, a 45-min session is recommended to close the knowledge gap on the Second Law.',
    time: '18m ago',
    unread: true,
    action: { type: 'create_session', label: 'Schedule Session' }
  },
  {
    id: 'n3',
    category: 'system',
    icon: Clock,
    iconColor: '#D9A441',
    title: 'Rotational Mechanics session starts in 30 minutes',
    body: 'Room: Advanced Mechanics — 14:30 with 3 attendees.',
    time: '28m ago',
    unread: true,
    action: { type: 'join_room', label: 'Join Now' }
  },
  {
    id: 'n4',
    category: 'mentions',
    icon: MessageCircle,
    iconColor: '#4F46E5',
    title: 'Rahul mentioned you in "Organic Chemistry Study Group"',
    body: '"@Aarav, could you explain the SN2 mechanism again? I am stuck on the inversion part."',
    time: '45m ago',
    unread: true,
    action: { type: 'reply', label: 'Reply' }
  },
  {
    id: 'n5',
    category: 'invites',
    icon: Users,
    iconColor: '#22C55E',
    title: 'Aditya Sharma invited you to a Chemistry session',
    body: 'SN1 vs SN2 Mechanisms — tonight at 7 PM.',
    time: '1h ago',
    unread: false,
    action: { type: 'accept_decline' }
  },
  {
    id: 'n6',
    category: 'system',
    icon: Clock,
    iconColor: '#D9A441',
    title: 'Reminder: Physics Midterm in 3 days',
    body: 'Review Kinematics and Thermodynamics chapters. You have 3 pending tasks for this.',
    time: '3h ago',
    unread: false,
  },
  {
    id: 'n7',
    category: 'system',
    icon: FileText,
    iconColor: '#B36357',
    title: 'New notes shared in your room',
    body: 'Sarah uploaded "Thermodynamics Cheat Sheet.pdf" to the ongoing study room.',
    time: '5h ago',
    unread: false,
    action: { type: 'view_notes', label: 'View Notes' }
  },
  {
    id: 'n8',
    category: 'system',
    icon: AlertTriangle,
    iconColor: '#EF4444',
    title: 'Missed Focus Goal',
    body: 'You missed your weekly goal of 20 hours by 2 hours. Let\'s make up for it this week!',
    time: '1d ago',
    unread: false,
  },
];
