"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { TrainerChatPage } from "@/components/TrainerChatPage";
import { AppPageLoading } from "@/components/AppPageShell";

export default function TrainerChatRoute() {
  return <Suspense fallback={<AppPageLoading label="Loading trainer chat..." />}><TrainerChatRouteContent /></Suspense>;
}

function TrainerChatRouteContent() {
  const params = useParams<{ trainerId: string }>();
  return <TrainerChatPage trainerId={params.trainerId} />;
}
