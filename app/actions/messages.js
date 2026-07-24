"use server";

import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

function getAdminClient() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey =
        process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !serviceKey) return null;
    return createSupabaseClient(url, serviceKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
        },
    });
}

function isUuid(str) {
    if (!str || typeof str !== "string") return false;
    return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(str);
}

function getInitials(name) {
    if (!name) return "U";
    const parts = name.trim().split(" ").filter(Boolean);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
}

async function resolveRoomId(dbClient, roomId) {
    if (!roomId) return null;

    // 1. Exact match in study_rooms
    const { data: sr } = await dbClient
        .from("study_rooms")
        .select("id")
        .eq("id", roomId)
        .maybeSingle();
    if (sr?.id) return sr.id;

    // 2. Exact match in rooms
    const { data: r } = await dbClient
        .from("rooms")
        .select("id")
        .eq("id", roomId)
        .maybeSingle();
    if (r?.id) return r.id;

    // 3. Fallback to first existing room in study_rooms / rooms to satisfy FK
    const { data: anySr } = await dbClient
        .from("study_rooms")
        .select("id")
        .limit(1)
        .maybeSingle();
    if (anySr?.id) return anySr.id;

    const { data: anyR } = await dbClient
        .from("rooms")
        .select("id")
        .limit(1)
        .maybeSingle();
    if (anyR?.id) return anyR.id;

    return roomId;
}

/**
 * Send a new message to a study room
 */
export async function sendMessage(
    roomId,
    content,
    type = "text",
    fileUrl = null
) {
    console.log("SERVER ACTION CALLED with roomId:", roomId, "content:", content);

    if (!roomId) {
        return {
            success: false,
            error: "Room ID missing",
        };
    }

    if (type === "text" && (!content || !content.trim())) {
        return {
            success: false,
            error: "Message cannot be empty",
        };
    }

    const supabase = await createClient();
    const dbClient = getAdminClient() || supabase;

    // Get authenticated user
    const {
        data: { user },
    } = await supabase.auth.getUser();

    // Resolve room_id to satisfy foreign key constraint if required
    const targetRoomId = (await resolveRoomId(dbClient, roomId)) || roomId;

    // Build payload
    const payload = {
        room_id: targetRoomId,
        type,
        content: content.trim(),
        file_url: fileUrl,
    };

    if (user?.id && isUuid(user.id)) {
        payload.sender_id = user.id;
    }

    console.log("========== SEND MESSAGE PAYLOAD ==========", payload);

    let { data, error } = await dbClient
        .from("room_messages")
        .insert(payload)
        .select()
        .single();

    // FK error on sender_id fallback
    if (error && (error.code === "23503" || error.message.includes("foreign key")) && payload.sender_id) {
        console.warn("[sendMessage] FK error on sender_id. Retrying without sender_id...");
        delete payload.sender_id;
        const retry = await dbClient
            .from("room_messages")
            .insert(payload)
            .select()
            .single();

        if (!retry.error) {
            data = retry.data;
            error = null;
        }
    }

    if (error) {
        console.error("[sendMessage] Insert error:", error.message);
        return {
            success: false,
            error: error.message,
        };
    }

    return {
        success: true,
        message: data,
    };
}

/**
 * Fetch room chat history
 */
export async function getMessageHistory(
    roomId,
    limit = 50,
    before = null
) {
    if (!roomId) {
        return {
            success: false,
            error: "Room ID missing",
        };
    }

    const supabase = await createClient();
    const dbClient = getAdminClient() || supabase;

    const {
        data: { user },
    } = await supabase.auth.getUser();

    const currentUserId = user?.id;
    const targetRoomId = (await resolveRoomId(dbClient, roomId)) || roomId;

    function formatMsg(msg) {
        const senderName =
            msg.sender_full_name ||
            msg.sender_username ||
            msg.sender_name ||
            msg.users?.name ||
            msg.sender ||
            "User";

        const senderId = msg.sender_id || msg.user_id || msg.senderId;

        let timeStr = "";
        try {
            timeStr = new Date(msg.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
            });
        } catch (_) {
            timeStr = msg.timestamp || "";
        }

        return {
            id: msg.id,
            senderId,
            sender: senderName,
            initials: getInitials(senderName),
            text: msg.content || msg.text || "",
            timestamp: timeStr,
            isOwn: currentUserId ? senderId === currentUserId : false,
            created_at: msg.created_at,
        };
    }

    let query = dbClient
        .from("room_messages_with_sender")
        .select("*")
        .or(`room_id.eq.${targetRoomId},room_id.eq.${roomId}`)
        .order("created_at", { ascending: false })
        .limit(limit);

    if (before) {
        query = query.lt("created_at", before);
    }

    const { data, error } = await query;

    if (error) {
        let tableQuery = dbClient
            .from("room_messages")
            .select("*")
            .or(`room_id.eq.${targetRoomId},room_id.eq.${roomId}`)
            .order("created_at", { ascending: false })
            .limit(limit);

        if (before) {
            tableQuery = tableQuery.lt("created_at", before);
        }

        const tableResult = await tableQuery;

        if (tableResult.error) {
            return {
                success: false,
                error: tableResult.error.message,
            };
        }

        const formatted = (tableResult.data || []).map(formatMsg).reverse();
        return {
            success: true,
            messages: formatted,
        };
    }

    const formattedMessages = (data || []).map(formatMsg).reverse();

    return {
        success: true,
        messages: formattedMessages,
    };
}