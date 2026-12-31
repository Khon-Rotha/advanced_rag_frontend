import * as React from "react";
import { ChatWorkspace } from "@/features/chat/chat-workspace";
import { Skeleton } from "@/components/ui/primitives";

export default function ChatPage() {
  return (
    <React.Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
      <ChatWorkspace />
    </React.Suspense>
  );
}
