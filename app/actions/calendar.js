"use server";

import { createClient } from "@/lib/supabase/server";

function formatEventRow(row) {
  const startDate = new Date(row.start_time);
  const endDate = new Date(row.end_time);

  const startTimeStr = startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const endTimeStr = endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

  let type = row.room_id ? 'room' : 'personal';
  let description = row.description || '';

  if (description) {
    const typeMatch = description.match(/\[Type:\s*(room|exam|personal|ai)\]/i);
    if (typeMatch) {
      type = typeMatch[1].toLowerCase();
      description = description.replace(/\[Type:\s*(room|exam|personal|ai)\]\s*/gi, '').trim();
    }
  }

  return {
    id: row.id,
    owner_id: row.owner_id,
    room_id: row.room_id,
    title: row.title,
    description,
    raw_description: row.description,
    start_time: row.start_time,
    end_time: row.end_time,
    date: startDate ? startDate.toISOString() : null,
    startTime: startTimeStr,
    endTime: endTimeStr,
    type,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

/**
 * Helper to combine date and time into an ISO timestamp string
 */
function buildIsoTimestamp(dateInput, timeStr) {
  if (!dateInput) return new Date().toISOString();

  let d;
  if (dateInput instanceof Date) {
    d = new Date(dateInput);
  } else if (typeof dateInput === 'string') {
    if (dateInput.includes('T')) {
      d = new Date(dateInput);
      if (!timeStr) return d.toISOString();
    } else {
      d = new Date(dateInput + 'T00:00:00');
    }
  } else {
    d = new Date();
  }

  if (timeStr && typeof timeStr === 'string' && timeStr.includes(':')) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    if (!isNaN(hours) && !isNaN(minutes)) {
      d.setHours(hours, minutes, 0, 0);
    }
  }

  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

/**
 * Create a new calendar event
 */
export async function createEvent(arg1, arg2, arg3, arg4, arg5) {
  let title, description, startTime, endTime, roomId, type, date;

  if (typeof arg1 === 'object' && arg1 !== null) {
    ({ title, description, startTime, endTime, roomId, type, date } = arg1);
  } else {
    title = arg1;
    description = arg2;
    startTime = arg3;
    endTime = arg4;
    roomId = arg5 || null;
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  let finalStart = startTime;
  let finalEnd = endTime;

  if (date || (typeof startTime === 'string' && !startTime.includes('T'))) {
    finalStart = buildIsoTimestamp(date || startTime, typeof startTime === 'string' && !startTime.includes('T') ? startTime : null);
  }
  if (date || (typeof endTime === 'string' && !endTime.includes('T'))) {
    finalEnd = buildIsoTimestamp(date || endTime, typeof endTime === 'string' && !endTime.includes('T') ? endTime : null);
  }

  if (!finalStart) finalStart = new Date().toISOString();
  if (!finalEnd) finalEnd = new Date(Date.now() + 3600000).toISOString();

  let formattedDesc = description || '';
  if (type && !roomId && (type === 'exam' || type === 'personal' || type === 'ai')) {
    formattedDesc = `[Type: ${type}] ${formattedDesc}`.trim();
  }

  const payload = {
    owner_id: user.id,
    title: title || 'New Event',
    description: formattedDesc,
    start_time: new Date(finalStart).toISOString(),
    end_time: new Date(finalEnd).toISOString(),
    room_id: roomId || null
  };

  const { data, error } = await supabase
    .from('calendar_events')
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error("[createEvent] Supabase insert error:", error);
    return { success: false, error: error.message };
  }

  return { success: true, event: formatEventRow(data) };
}

/**
 * Update an existing calendar event
 */
export async function updateEvent(eventId, updates) {
  if (!eventId) return { success: false, error: "Event ID is required" };

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const payload = {};
  if (updates.title !== undefined) payload.title = updates.title;

  let desc = updates.description !== undefined ? updates.description : undefined;
  if (updates.type && (updates.type === 'exam' || updates.type === 'personal' || updates.type === 'ai')) {
    const baseDesc = desc !== undefined ? desc : '';
    payload.description = `[Type: ${updates.type}] ${baseDesc}`.trim();
  } else if (desc !== undefined) {
    payload.description = desc;
  }

  if (updates.startTime || updates.start_time || updates.date) {
    const st = updates.startTime || updates.start_time;
    payload.start_time = buildIsoTimestamp(updates.date || st, typeof st === 'string' && !st.includes('T') ? st : null);
  }

  if (updates.endTime || updates.end_time || updates.date) {
    const et = updates.endTime || updates.end_time;
    payload.end_time = buildIsoTimestamp(updates.date || et, typeof et === 'string' && !et.includes('T') ? et : null);
  }

  if (updates.roomId !== undefined || updates.room_id !== undefined) {
    payload.room_id = updates.roomId !== undefined ? updates.roomId : updates.room_id;
  }

  payload.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from('calendar_events')
    .update(payload)
    .eq('id', eventId)
    .select()
    .single();

  if (error) {
    console.error("[updateEvent] Supabase update error:", error);
    return { success: false, error: error.message };
  }

  return { success: true, event: formatEventRow(data) };
}

/**
 * Delete a calendar event
 */
export async function deleteEvent(eventId) {
  if (!eventId) return { success: false, error: "Event ID is required" };

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const { error } = await supabase
    .from('calendar_events')
    .delete()
    .eq('id', eventId);

  if (error) {
    console.error("[deleteEvent] Supabase delete error:", error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Get events for a specific month
 */
export async function getEventsForMonth(year, month) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { success: false, error: "Unauthorized", events: [] };
  }

  const y = Number(year) || new Date().getFullYear();
  const m = Number(month) !== undefined ? Number(month) : new Date().getMonth();

  const rangeStart = new Date(y, m, 1 - 7).toISOString();
  const rangeEnd = new Date(y, m + 1, 14).toISOString();

  const { data, error } = await supabase
    .from('calendar_events')
    .select('*')
    .gte('start_time', rangeStart)
    .lte('start_time', rangeEnd)
    .order('start_time', { ascending: true });

  if (error) {
    console.error("[getEventsForMonth] Supabase select error:", error);
    return { success: false, error: error.message, events: [] };
  }

  return {
    success: true,
    events: (data || []).map(formatEventRow)
  };
}

/**
 * Get events for an arbitrary date range
 */
export async function getEventsForRange(startDate, endDate) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { success: false, error: "Unauthorized", events: [] };
  }

  const startIso = startDate ? new Date(startDate).toISOString() : new Date(0).toISOString();
  const endIso = endDate ? new Date(endDate).toISOString() : new Date(Date.now() + 365 * 86400000).toISOString();

  const { data, error } = await supabase
    .from('calendar_events')
    .select('*')
    .gte('start_time', startIso)
    .lte('start_time', endIso)
    .order('start_time', { ascending: true });

  if (error) {
    console.error("[getEventsForRange] Supabase select error:", error);
    return { success: false, error: error.message, events: [] };
  }

  return {
    success: true,
    events: (data || []).map(formatEventRow)
  };
}
