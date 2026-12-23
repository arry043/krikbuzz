"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ApiClientError } from "@/services/api/errors";

function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof ApiClientError) {
            if (error.kind === "aborted") return false;
            if (error.statusCode === 429) return false;
            if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
              return false;
            }
          }
          return failureCount < 1;
        },
      },
      mutations: {
        // Never blindly retry mutations (predictions, chat, auth)
        retry: false,
      },
    },
  });
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createAppQueryClient);
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
