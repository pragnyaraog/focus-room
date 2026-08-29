"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { getCurrentUser } from "@/lib/realtime/get-user";
import {
    sendMessage,
    getMessageHistory,
} from "@/app/actions/messages";

function getInitials(name) {
    if (!name) return "U";
    const parts = name.trim().split(" ").filter(Boolean);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
}

function formatMessage(msg, currentUserId) {
    const senderName =
        msg.sender ||
        msg.sender_full_name ||
        msg.sender_username ||
        msg.sender_name ||
        msg.users?.name ||
        "User";

    const msgSenderId = msg.senderId || msg.sender_id || msg.user_id;

    let timeStr = msg.timestamp;
    if (!timeStr && msg.created_at) {
        try {
            timeStr = new Date(msg.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
            });
        } catch (_) { }
    }

    return {
        id: msg.id,
        senderId: msgSenderId,
        sender: senderName,
        initials: msg.initials || getInitials(senderName),
        text: msg.text || msg.content || "",
        timestamp: timeStr || "",
        isOwn: currentUserId ? (msgSenderId === currentUserId || msg.isOwn === true) : Boolean(msg.isOwn),
        created_at: msg.created_at,
    };
}

export function useRoomMessages(roomId) {
    const supabase = createClient();

    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [currentUserId, setCurrentUserId] = useState(null);

    // Get current user identity
    useEffect(() => {
        async function fetchUser() {
            const user = await getCurrentUser();
            if (user?.id) setCurrentUserId(user.id);
        }
        fetchUser();
    }, []);

    // Load previous messages
    useEffect(() => {
        if (!roomId) return;

        async function loadMessages() {
            setLoading(true);

            const result = await getMessageHistory(roomId);

            if (!result.success) {
                setError(result.error);
            } else {
                const formatted = (result.messages || []).map((m) =>
                    formatMessage(m, currentUserId)
                );
                setMessages(formatted);
            }

            setLoading(false);
        }

        loadMessages();
    }, [roomId, currentUserId]);

    // Realtime subscription for live room updates
    useEffect(() => {
        if (!roomId) return;

        const handleRealtimeUpdate = (payload) => {
            console.log("🔥 REALTIME INSERT DETECTED:", payload);

            if (payload?.new) {
                const newFormatted = formatMessage(payload.new, currentUserId);
                setMessages((prev) => {
                    // Replace a matching temp message (same id or temp-* prefix match by text+own flag)
                    const tempIdx = prev.findIndex(
                        (m) => String(m.id).startsWith('temp-') && m.text === newFormatted.text && m.isOwn === newFormatted.isOwn
                    );
                    if (tempIdx !== -1) {
                        // Swap temp with confirmed server message
                        const next = [...prev];
                        next[tempIdx] = newFormatted;
                        return next;
                    }
                    // Skip if exact id already present
                    if (prev.some((m) => m.id === newFormatted.id)) {
                        return prev;
                    }
                    return [...prev, newFormatted];
                });
            }
        };

        const channelName = `realtime-room-${roomId}`;
        const channel = supabase
            .channel(channelName)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "room_messages",
                },
                handleRealtimeUpdate
            )
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "messages",
                },
                handleRealtimeUpdate
            )
            .subscribe((status) => {
                console.log("🔥 REALTIME CHANNEL STATUS:", status);
            });

        return () => {
            supabase.removeChannel(channel);
        };
    }, [roomId, supabase, currentUserId]);

    const handleSend = useCallback(
        async (content) => {
            console.log("HOOK SEND CALLED");
            console.log("roomId =", roomId);
            if (!content || !content.trim()) return;

            const tempId = `temp-${Date.now()}`;

            const tempMessage = {
                id: tempId,
                senderId: currentUserId,
                sender: "You",
                initials: "YO",
                text: content,
                timestamp: new Date().toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false,
                }),
                isOwn: true,
            };

            // Show immediately
            setMessages((prev) => [...prev, tempMessage]);

            console.log("Sending:", content);

            const result = await sendMessage(roomId, content);

            console.log("Server returned:", result);

            if (!result.success) {
                console.error('[useRoomMessages] Send failed:', result.error);
                // Remove temporary message if send failed
                setMessages((prev) => prev.filter((m) => m.id !== tempId));
            }
        },
        [roomId, currentUserId]
    );

    return {
        messages,
        loading,
        error,
        send: handleSend,
    };
}