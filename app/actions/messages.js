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

function stringToUuid(str) {
    if (!str) return "00000000-0000-4000-8000-000000000000";
    if (isUuid(str)) return str;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
    }
    const hex = Math.abs(hash).toString(16).padStart(8, "0");
    return `${hex.slice(0, 8)}-4000-8000-8000-${(hex + hex).slice(0, 12)}`;
}

function getInitials(name) {
    if (!name) return "U";
    const parts = name.trim().split(" ").filter(Boolean);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
}

async function ensureRoomExists(dbClient, roomId) {
    if (!roomId) return null;

    const validUuid = stringToUuid(roomId);

    // 1. Check if study_rooms has this room
    const { data: sr } = await dbClient
        .from("study_rooms")
        .select("id")
        .or(`id.eq.${validUuid},id.eq.${roomId},room_code.eq.${roomId}`)
        .maybeSingle();

    if (sr?.id) return sr.id;

    // 2. Check if rooms table has this room
    const { data: r } = await dbClient
        .from("rooms")
        .select("id")
        .or(`id.eq.${validUuid},id.eq.${roomId},room_code.eq.${roomId}`)
        .maybeSingle();

    if (r?.id) return r.id;

    // 3. Auto-insert room into study_rooms to satisfy FK constraint
    try {
        const { data: inserted } = await dbClient
            .from("study_rooms")
            .upsert({
                id: validUuid,
                name: "Study Room",
                subject: "General",
                difficulty: "Medium",
                language: "English",
                room_code: roomId.replace(/[^A-Z0-9]/gi, '').slice(0, 8).toUpperCase() || 'ROOM1234',
            }, { onConflict: "id" })
            .select("id")
            .maybeSingle();

        if (inserted?.id) return inserted.id;
    } catch (_) {}

    return validUuid;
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

    // Resolve or auto-create room in DB to satisfy FK constraints
    const targetRoomId = (await ensureRoomExists(dbClient, roomId)) || stringToUuid(roomId);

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

    // Create notification for recipient room member(s)
    try {
        let recipientIds = [];

        // 1. Check room_members for members other than the sender
        const { data: members } = await dbClient
            .from("room_members")
            .select("user_id")
            .eq("room_id", targetRoomId)
            .neq("user_id", user?.id || "");

        if (members && members.length > 0) {
            recipientIds = members.map((m) => m.user_id).filter(Boolean);
        }

        // 2. Fallback: check study_rooms created_by or ai_matches
        if (recipientIds.length === 0) {
            const { data: roomData } = await dbClient
                .from("study_rooms")
                .select("created_by")
                .eq("id", targetRoomId)
                .maybeSingle();

            if (roomData?.created_by && roomData.created_by !== user?.id) {
                recipientIds.push(roomData.created_by);
            }
        }

        // De-duplicate recipient IDs
        recipientIds = Array.from(new Set(recipientIds));

        if (recipientIds.length > 0) {
            let senderName = "A study partner";
            if (user?.id) {
                const { data: senderProf } = await dbClient
                    .from("profiles")
                    .select("full_name, username")
                    .eq("id", user.id)
                    .maybeSingle();

                if (senderProf) {
                    senderName = senderProf.full_name || senderProf.username || senderName;
                }
            }

            const truncatedText = content.trim().length > 60
                ? `${content.trim().slice(0, 60)}...`
                : content.trim();

            const notificationsToInsert = recipientIds.map((recId) => ({
                user_id: recId,
                type: "new_message",
                title: `New message from ${senderName}`,
                message: truncatedText,
                is_read: false,
                created_at: new Date().toISOString(),
            }));

            await dbClient.from("notifications").insert(notificationsToInsert);
        }
    } catch (notifErr) {
        console.warn("[sendMessage] Notification creation warning:", notifErr.message);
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
    const targetRoomId = (await ensureRoomExists(dbClient, roomId)) || stringToUuid(roomId);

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