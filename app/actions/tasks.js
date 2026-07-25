"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

function formatDueDateForDb(dueDate) {
  if (!dueDate) return null;
  if (typeof dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    return dueDate;
  }
  const d = new Date(dueDate);
  if (isNaN(d.getTime())) return null;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatTaskRow(row) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let isOverdue = false;
  let dueDateObj = null;

  if (row.due_date) {
    dueDateObj = new Date(row.due_date + 'T00:00:00');
    if (!row.is_completed && dueDateObj < today) {
      isOverdue = true;
    }
  }

  return {
    id: row.id,
    owner_id: row.owner_id,
    title: row.title,
    subject: row.subject || 'General',
    priority: row.priority || 'medium',
    due_date: row.due_date,
    dueDate: dueDateObj ? dueDateObj.toISOString() : null,
    completed: Boolean(row.is_completed),
    is_completed: Boolean(row.is_completed),
    completed_at: row.completed_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    isOverdue
  };
}

/**
 * Create a new task in study_tasks
 */
export async function createTask(arg1, arg2, arg3, arg4) {
  let title, subject, priority, dueDate;

  if (typeof arg1 === 'object' && arg1 !== null) {
    ({ title, subject, priority, dueDate } = arg1);
  } else {
    title = arg1;
    subject = arg2;
    priority = arg3;
    dueDate = arg4;
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const formattedDueDate = formatDueDateForDb(dueDate || new Date());

  const payload = {
    owner_id: user.id,
    title: title ? title.trim() : 'Untitled Task',
    subject: subject ? subject.trim() : 'General',
    priority: ['low', 'medium', 'high'].includes(priority) ? priority : 'medium',
    due_date: formattedDueDate,
    is_completed: false
  };

  const { data, error } = await supabase
    .from('study_tasks')
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error("[createTask] Supabase insert error:", error);
    return { success: false, error: error.message };
  }

  revalidatePath('/dashboard');
  revalidatePath('/planner');
  revalidatePath('/calendar');

  return { success: true, task: formatTaskRow(data) };
}

/**
 * Update an existing task in study_tasks
 */
export async function updateTask(taskId, updates) {
  if (!taskId) return { success: false, error: "Task ID is required" };

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const payload = {};
  if (updates.title !== undefined) payload.title = updates.title.trim();
  if (updates.subject !== undefined) payload.subject = updates.subject.trim();
  if (updates.priority !== undefined && ['low', 'medium', 'high'].includes(updates.priority)) {
    payload.priority = updates.priority;
  }
  if (updates.completed !== undefined) {
    payload.is_completed = Boolean(updates.completed);
  } else if (updates.is_completed !== undefined) {
    payload.is_completed = Boolean(updates.is_completed);
  }

  if (payload.is_completed !== undefined) {
    payload.completed_at = payload.is_completed ? new Date().toISOString() : null;
  }

  if (updates.dueDate !== undefined || updates.due_date !== undefined) {
    const rawDate = updates.dueDate !== undefined ? updates.dueDate : updates.due_date;
    payload.due_date = formatDueDateForDb(rawDate);
  }

  payload.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from('study_tasks')
    .update(payload)
    .eq('id', taskId)
    .eq('owner_id', user.id)
    .select()
    .single();

  if (error) {
    console.error("[updateTask] Supabase update error:", error);
    return { success: false, error: error.message };
  }

  if (payload.is_completed) {
    try {
      await supabase.rpc('record_daily_activity', { target_user_id: user.id });
    } catch (e) {
      console.error("[updateTask] record_daily_activity error:", e);
    }
  }

  revalidatePath('/dashboard');
  revalidatePath('/planner');
  revalidatePath('/calendar');

  return { success: true, task: formatTaskRow(data) };
}

/**
 * Delete a task from study_tasks
 */
export async function deleteTask(taskId) {
  if (!taskId) return { success: false, error: "Task ID is required" };

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const { error } = await supabase
    .from('study_tasks')
    .delete()
    .eq('id', taskId)
    .eq('owner_id', user.id);

  if (error) {
    console.error("[deleteTask] Supabase delete error:", error);
    return { success: false, error: error.message };
  }

  revalidatePath('/dashboard');
  revalidatePath('/planner');
  revalidatePath('/calendar');

  return { success: true };
}

/**
 * Get tasks with optional filter ('today', 'upcoming', 'all')
 */
export async function getTasks(filter = 'all') {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { success: false, error: "Unauthorized", tasks: [] };
  }

  const todayStr = new Date().toISOString().split('T')[0];

  let query = supabase.from('study_tasks').select('*').eq('owner_id', user.id);

  if (filter === 'today') {
    query = query.or(`due_date.lte.${todayStr},due_date.is.null`);
  } else if (filter === 'upcoming') {
    query = query.gt('due_date', todayStr).eq('is_completed', false);
  }

  query = query.order('created_at', { ascending: false });

  const { data, error } = await query;

  if (error) {
    console.error("[getTasks] Supabase select error:", error);
    return { success: false, error: error.message, tasks: [] };
  }

  const tasks = (data || []).map(formatTaskRow);

  return {
    success: true,
    tasks
  };
}
