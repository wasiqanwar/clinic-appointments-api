"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io } from "socket.io-client";
import { api } from "@/lib/api";

export function useClinicSocket(token: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!token) {
      return;
    }
    const socket = io(api.url, {
      auth: { token },
      transports: ["websocket"],
    });
    const invalidate = () => {
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
      void queryClient.invalidateQueries({ queryKey: ["members"] });
    };
    socket.on("appointment.created", invalidate);
    socket.on("appointment.updated", invalidate);
    socket.on("appointment.cancelled", invalidate);
    socket.on("member.changed", invalidate);
    return () => {
      socket.disconnect();
    };
  }, [queryClient, token]);
}
